import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';

const SCRIPT = join(import.meta.dirname, 'check-boundaries.mjs');

// Copia del script con las listas cargadas, como queda instalado en un proyecto.
const dirCopia = mkdtempSync(join(tmpdir(), 'fronteras-script-'));
after(() => rmSync(dirCopia, { recursive: true }));
const CON_LISTAS = join(dirCopia, 'check-boundaries.mjs');
const copia = readFileSync(SCRIPT, 'utf8')
  .replace('const FRAMEWORK_UI = [', "const FRAMEWORK_UI = ['marco', ")
  .replace('const PERMITIDOS = [', "const PERMITIDOS = ['@marco/consultas', ");
writeFileSync(CON_LISTAS, copia);

function verificar(archivo, codigo, { conFeature = true, script = SCRIPT } = {}) {
  const src = mkdtempSync(join(tmpdir(), 'fronteras-'));
  try {
    if (conFeature) {
      mkdirSync(join(src, 'features/a'), { recursive: true });
      writeFileSync(join(src, 'features/a/index.ts'), '');
    }
    mkdirSync(dirname(join(src, archivo)), { recursive: true });
    writeFileSync(join(src, archivo), codigo);
    return spawnSync(process.execPath, [script, src], { encoding: 'utf8', timeout: 10_000 });
  } finally {
    rmSync(src, { recursive: true });
  }
}

const listaComentada = (comentario) => `export {\n${Array.from({ length: 30 }, (_, i) => `  n${i}, ${comentario}`).join('\n')}\n};`;

const prohibidos = [
  ['features/a/ui/x.tsx', "import { Vista } from '@/platform/camara';", /ui no importa platform/],
  ['features/a/ui/x.tsx', "import type { Foto } from '@/platform/camara';", /ui no importa platform/],
  ['features/a/ui/x.tsx', "import type { B } from '@/features/b';", /features no puede depender/],
  ['features/a/ui/x.tsx', "const b = require('@/features/b');", /features no puede depender/],
  ['features/a/ui/x.tsx', "const b = import('@/features/b');", /features no puede depender/],
  ['features/a/ui/x.tsx', "import { niñosPresentes } from '@/features/b';", /features no puede depender de features\/b/],
  ['features/a/ui/x.tsx', "import { nin\u0303osPresentes } from '@/features/b';", /features no puede depender de features\/b/],
  ['features/a/ui/x.tsx', "export { cargarJornada, sesión } from '@/features/b';", /features no puede depender de features\/b/],
  ['features/a/ui/x.jsx', "import { api } from '../infraestructura/api';", /ui no importa infraestructura/],
  ['features/a/ui/x.tsx', "import { navegador } from 'marco-navegacion';", /envolvelo en platform/],
  ['features/a/ui/x.tsx', "import { Y } from '..';", /por su index/],
  ['features/a/aplicacion/x.ts', "import { Aviso } from 'marco-nativo';", /envolvelo en platform/],
  ['features/a/aplicacion/x.ts', "import { gps } from '@/platform/gps';", /aplicacion no importa platform/],
  ['features/a/aplicacion/x.ts', "import { Y } from '../ui/Y';", /aplicacion no importa ui/],
  ['features/a/dominio/reglas.ts', "import { estado } from 'marco';", /dominio solo importa de su propio dominio/],
  ['features/a/dominio/pedidos/regla.ts', "import { api } from '../../infraestructura/api';", /dominio solo importa de su propio dominio/],
  ['features/a/infraestructura/x.ts', "import * as gps from 'marco-ubicacion';", /envolvelo en platform/],
  ['features/a/infraestructura/x.ts', "import S from '@marco-nativo/almacen';", /envolvelo en platform/],
  ['composicion/x.ts', "import { store } from '@/features/a/aplicacion/store';", /import profundo/],
  ['composicion/x.ts', "import x from '@/app';", /composicion no puede depender/],
  ['platform/gps/index.ts', "import { red } from '@/platform/red';", /platform no puede depender/],
  ['shared/ui/x.ts', "import { gps } from '@/platform/gps';", /shared no puede depender/],
  ['components/Viejo.tsx', "import { X } from '@/features/a/ui/X';", /import profundo/],
  ['features/a/aplicacion/x.ts', "import { repo } from '../infraestructura/repo';", /aplicacion no importa infraestructura/],
  ['features/a/dominio/x.ts', "import type { P } from '../aplicacion/puertos';", /dominio solo importa de su propio dominio/],
  ['features/a/infraestructura/x.ts', "import { X } from '../ui/X';", /infraestructura no importa ui/],
  ['features/a/model/x.ts', '', /capas ui, aplicacion, dominio e infraestructura/],
  ['features/a/ui/x.tsx', "import * as gps from 'marco-ubicacion';", /marco-ubicacion: paquete no permitido ahí: envolvelo en platform/],
  ['features/a/ui/x.tsx', "import { navegacion } from '@marco-navegacion/nativo';", /paquete no permitido ahí/],
  ['features/a/hooks/x.ts', "import { api } from '../infraestructura/api';", /hooks\/x\.ts: .*capas ui, aplicacion, dominio e infraestructura/],
  ['features/a/x.ts', '', /a\/x\.ts: .*capas ui, aplicacion, dominio e infraestructura/],
  ['features/a/aplicacion/x.ts', "import { Boton } from '@/shared/ui';", /aplicacion no importa shared\/ui/],
  ['features/a/infraestructura/x.ts', "import { Boton } from '@/shared/ui';", /infraestructura no importa shared\/ui/],
  ['shared/ui/x.ts', "import { navegador } from 'marco-navegacion';", /paquete no permitido ahí/],
  ['features/a/ui/x.tsx', "import { s } from '~/features/b/aplicacion/store';", /usá el alias @\/ o corregilo/],
  ['composicion/x.ts', "import { B } from 'src/features/b';", /usá el alias @\/ o corregilo/],
  ['features/a/aplicacion/x.js', "import { B } from '@/features/b';", /features no puede depender/],
  ['features/a/dominio/reglas.js', "const m = require('marco');", /dominio solo importa/],
  ['features/a/ui/x.jsx', "import { navegador } from 'marco-navegacion';", /envolvelo en platform/],
  ['features/a/ui/X.componente', "<script>\nimport { B } from '@/features/b';\n</script>", /a\/ui\/X\.componente → @\/features\/b: features no puede depender/],
  ['features/a/ui/x.tsx', "import {\n  B, // arranca el GPS\n} from '@/features/b';", /features no puede depender de features\/b/],
  ['features/a/ui/x.tsx', "export {\n  B, /* arranca el GPS */\n} from '@/features/b';", /features no puede depender de features\/b/],
  ['features/a/ui/x.tsx', "import {\n  B, // viene from 'marco'\n} from '@/features/b';", /features no puede depender de features\/b/],
  ['features/a/ui/x.tsx', "import { Y } from '../index.js';", /por su index/],
  ['features/a/ui/x.tsx', "import { Y } from '../index.ts';", /por su index/],
  ['features/a/ui/x.tsx', "import { Y } from '../index.jsx';", /por su index/],
  ['features/a/ui/x.tsx', "import { Y } from '../index.tsx';", /por su index/],
  ['features/a/ui/x.tsx', "import { B } from '@/features/b/index.js';", /features no puede depender de features\/b/],
  ['composicion/x.ts', "import { t } from '@/features/a/aplicacion/turnos.js';", /import profundo, usá la API pública de features\/a/],
  ['features/a/aplicacion/x.js', "/** @typedef {import('@/features/b').B} B */", /features no puede depender/],
  ['app/rutas.ts', "import(/* nombre b */ '@/features/b/ui/B')", /import profundo, usá la API pública de features\/b/],
  ['features/a/ui/X.ts', "import(/* nombre b */ '@/features/b')", /features no puede depender de features\/b/],
  ['composicion/x.ts', "import { x } from '$features/recepcion/aplicacion/recepcion';", /composicion\/x\.ts → \$features\/recepcion\/aplicacion\/recepcion: usá el alias @\/ o corregilo en el script/],
  ['composicion/x.ts', "import { x } from '$platform/camara';", /composicion\/x\.ts → \$platform\/camara: usá el alias @\/ o corregilo en el script/],
  ['composicion/x.ts', "import { x } from '$shared/ui';", /composicion\/x\.ts → \$shared\/ui: usá el alias @\/ o corregilo en el script/],
  ['composicion/x.ts', "import { x } from '$composicion/sesion';", /composicion\/x\.ts → \$composicion\/sesion: usá el alias @\/ o corregilo en el script/],
];
for (const [archivo, codigo, motivo] of prohibidos)
  test(`prohíbe en ${archivo}: ${codigo}`, () => {
    const { status, stderr } = verificar(archivo, codigo);
    assert.equal(status, 1);
    assert.match(stderr, motivo);
  });

const permitidos = [
  ['composicion/x.ts', "import { Vista } from '@/platform/camara';"],
  ['features/a/index.ts', "export { X } from './ui/X';\nexport { leer } from './aplicacion/x';"],
  ['features/a/ui/x.tsx', "import { Vista } from 'marco';\nimport { Boton } from '@/shared/ui';\nimport { caso } from '../aplicacion/caso';", CON_LISTAS],
  ['features/a/aplicacion/x.ts', "import type { Store } from '@/shared/estado';\nimport { regla } from '../dominio/reglas';"],
  ['features/a/index.ts', "import { repo } from './infraestructura/repo';\nimport { crear } from './aplicacion/casos';"],
  ['features/a/infraestructura/x.ts', "import { regla } from '../dominio/reglas';\nimport type { Puerto } from '../aplicacion/puertos';"],
  ['features/a/dominio/reglas.ts', "import type { X } from './tipos';"],
  ['features/a/infraestructura/x.ts', "import { gps } from '@/platform/gps';\nimport type { Pedido } from '../dominio/reglas';"],
  ['shared/ui/x.ts', "import { crearStore } from '@/shared/estado';"],
  ['composicion/x.ts', "import { navegador } from 'marco-navegacion';\nimport { A } from '@/features/a';"],
  ['app/_layout.tsx', "import '@/global.css';\nimport { deps } from '@/composicion';"],
  ['App.tsx', "import { A } from '@/features/a';"],
  ['components/Viejo.tsx', "import { Boton } from '@/shared/ui';"],
  ['app/vieja.tsx', "import { Boton } from '@/components/boton';"],
  ['shared/estado/index.ts', "import { consultar } from '@marco/consultas';", CON_LISTAS],
  ['platform/gps/index.ts', "import * as gps from 'marco-ubicacion';"],
  ['features/a/ui/x.tsx', "import { estado } from 'marco';\nimport { jsx } from 'marco/interno';", CON_LISTAS],
  ['shared/ui/x.ts', "import { Vista } from 'marco';\nimport x from 'marco/interno';", CON_LISTAS],
  ['shared/ui/x.ts', "import { consultar } from '@marco/consultas';", CON_LISTAS],
  ['features/a/ui/x.tsx', "import { consultar } from '@marco/consultas';\nimport x from '@marco/consultas/interno';", CON_LISTAS],
  ['features/a/ui/X.componente', "<script>\nimport { caso } from '../aplicacion/caso';\nimport { Boton } from '@/shared/ui';\n</script>"],
  ['features/a/ui/X.componente', "<style>\n@import '@/shared/ui/formulario.css';\n</style>"],
  ['features/a/estilos.css', "@import '@/features/b/estilos.css';"],
  ['features/a/estilos.scss', '@import "marco/estilos";'],
  ['features/a/README.md', "import { B } from '@/features/b';"],
  ['features/a/ui/X.test.componente', "import { B } from '@/features/b';"],
  ['features/a/ui/x.spec.ts', "import { x } from 'paquete-de-pruebas';"],
  ['features/a/logo.svg', '<svg></svg>'],
  ['features/a/aplicacion/x.ts', listaComentada('// arranca el GPS')],
  ['features/a/aplicacion/x.ts', listaComentada('/* arranca el GPS */')],
  [
    'composicion/x.ts',
    [
      "import { a } from '@/features/a/index.js';",
      "import { b } from '@/features/a/index.ts';",
      "import { c } from '@/features/a/index.jsx';",
      "import { d } from '@/features/a/index.tsx';",
    ].join('\n'),
  ],
  ['features/a/infraestructura/x.js', "/** @returns {Promise<import('../dominio/reglas.js').Pedido[]>} */"],
  ['features/a/infraestructura/x.js', "/** @typedef {import('../dominio/reglas.js').Pedido} Pedido */"],
  ['features/a/infraestructura/x.js', "/** @import { Pedido } from '../dominio/reglas.js' */"],
  ['composicion/x.ts', "import { irA } from '$app/navegacion';"],
  ['features/a/ui/x.ts', "import logo from '/logo.svg';\nimport obra from '@/assets/obra.svg?url';"],
];
for (const [archivo, codigo, script] of permitidos)
  test(`permite los imports normales de ${archivo}`, () => {
    const { status, stdout } = verificar(archivo, codigo, { script });
    assert.equal(status, 0);
    assert.equal(stdout, 'Fronteras OK\n');
  });

for (const archivo of ['features/a/aplicacion/x.ts', 'features/a/infraestructura/x.ts', 'features/a/index.ts', 'shared/estado/index.ts'])
  test(`el framework de interfaz no se importa en ${archivo}`, () => {
    const { status, stderr } = verificar(archivo, "import { x } from 'marco';", { script: CON_LISTAS });
    assert.equal(status, 1);
    assert.match(stderr, /\/x\.ts → marco: el framework de interfaz|\/index\.ts → marco: el framework de interfaz/);
  });

test('permite un paquete con scope solo por su nombre completo', () => {
  const { status, stderr } = verificar('features/a/ui/x.tsx', "import x from '@marco/consultas-extra';", { script: CON_LISTAS });
  assert.equal(status, 1);
  assert.match(stderr, /@marco\/consultas-extra: paquete no permitido ahí/);
});

test('con solo la ruta interna en la lista, no permite las demás del paquete', () => {
  const script = join(dirCopia, 'check-boundaries-ruta-interna.mjs');
  writeFileSync(script, readFileSync(SCRIPT, 'utf8').replace('const FRAMEWORK_UI = [', "const FRAMEWORK_UI = ['marco/imagen'"));
  assert.equal(verificar('features/a/ui/x.tsx', "import x from 'marco/imagen';", { script }).status, 0);
  const { status, stderr } = verificar('features/a/ui/x.tsx', "import x from 'marco/navegacion';", { script });
  assert.equal(status, 1);
  assert.match(stderr, /→ marco\/navegacion: paquete no permitido ahí/);
});

test('avisa, sin fallar, cuando un módulo usa código viejo', () => {
  const { status, stdout } = verificar('features/a/ui/x.tsx', "import { fecha } from '@/utils/fecha';");
  assert.equal(status, 0);
  assert.match(stdout, /fuera de la estructura:\n.*utils\/fecha/);
});

for (const viejo of ['@/services/productos.service', '@/components/Precio.componente'])
  test(`avisa del código viejo con un punto en el nombre: ${viejo}`, () => {
    const { status, stdout } = verificar('composicion/x.ts', `import { x } from '${viejo}';`);
    assert.equal(status, 0);
    assert.ok(stdout.includes(`fuera de la estructura:\n`) && stdout.includes(`→ ${viejo}\n`), stdout);
  });

test('no avisa de los archivos que no son código', () => {
  const extensiones = 'css scss sass less styl json md svg png jpg jpeg gif webp avif ico woff woff2 ttf otf mp3 mp4 wav ogg webm';
  const imports = [...extensiones.split(' ').map((e) => `@/archivo.${e}`), '@/LOGO.PNG'];
  const { status, stdout } = verificar('composicion/x.ts', imports.map((i) => `import '${i}';`).join('\n'));
  assert.equal(status, 0);
  assert.equal(stdout, 'Fronteras OK\n');
});

test('falla si no encuentra ninguna feature', () => {
  const { status, stderr } = verificar('composicion/x.ts', '', { conFeature: false });
  assert.equal(status, 1);
  assert.match(stderr, /fronteras-\w+: no encontré ninguna feature/);
});

function correr(carpeta) {
  return spawnSync(process.execPath, [join(import.meta.dirname, 'check-boundaries.mjs'), carpeta], { encoding: 'utf8' });
}

test('falla si el alias repite la carpeta verificada', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'fronteras-'));
  try {
    for (const carpeta of ['src', 'fuente']) {
      const base = join(raiz, carpeta);
      mkdirSync(join(base, 'features/a'), { recursive: true });
      writeFileSync(join(base, 'features/a/index.ts'), `import { s } from '@/${carpeta}/features/b/aplicacion/store';`);
      const { status, stdout, stderr } = correr(base);
      assert.equal(status, 1);
      assert.match(stderr, new RegExp(`a/index\\.ts → @/${carpeta}/features/b/aplicacion/store: .*apuntar a ${carpeta}; importá sin repetir`));
      assert.equal(stdout, '');
    }
  } finally {
    rmSync(raiz, { recursive: true });
  }
});

test('una ruta absoluta no saltea las fronteras', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'fronteras-'));
  try {
    for (const [i, [archivo, ruta]] of [
      ['features/a/ui/x.ts', '/src/features/b/index.ts'],
      ['features/a/ui/x.ts', '/src/features/b/ui/foto.svg'],
      ['features/a/dominio/reglas.ts', '/logo.svg'],
    ].entries()) {
      const base = join(raiz, `${i}`, 'src');
      mkdirSync(dirname(join(base, archivo)), { recursive: true });
      writeFileSync(join(base, archivo), `import x from '${ruta}';`);
      const { status, stderr } = correr(base);
      assert.equal(status, 1);
      assert.ok(stderr.includes(`→ ${ruta}: `), stderr);
    }
  } finally {
    rmSync(raiz, { recursive: true });
  }
});

test('falla con un mensaje claro si la carpeta no existe', () => {
  const { status, stderr } = correr(join(tmpdir(), 'fronteras-no-existe', 'src'));
  assert.equal(status, 1);
  assert.match(stderr, /fronteras-no-existe\/src: la carpeta a verificar no existe/);
  assert.doesNotMatch(stderr, /ENOENT/);
});

// Copia en la que relative() devuelve barras invertidas, como en Windows: es la única que arma la ruta que se separa.
const EN_WINDOWS = join(dirCopia, 'check-boundaries-windows.mjs');
const windows = readFileSync(SCRIPT, 'utf8').replace(
  "relative, resolve } from 'node:path';",
  "resolve, win32 } from 'node:path';\nconst { relative } = win32;",
);
assert.match(windows, /const \{ relative \} = win32;/);
writeFileSync(EN_WINDOWS, windows);

test('en Windows acepta el código correcto', () => {
  const { status, stdout } = verificar('features/a/ui/x.tsx', "import { caso } from '../aplicacion/caso';", { script: EN_WINDOWS });
  assert.equal(status, 0);
  assert.equal(stdout, 'Fronteras OK\n');
});

test('en Windows prohíbe importar otra feature', () => {
  const { status, stderr } = verificar('features/a/ui/x.tsx', "import { B } from '@/features/b';", { script: EN_WINDOWS });
  assert.equal(status, 1);
  assert.match(stderr, /features no puede depender de features\/b/);
});
