// Verifica las fronteras entre módulos y capas de la arquitectura vertical slices. Sin dependencias: lee los imports con una regex.
// Uso: node scripts/check-boundaries.mjs [carpeta], por defecto src.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';

const ALIAS = '@/'; // alias de tsconfig.json que apunta a la carpeta verificada
// Completar al instalar. El paquete que navega no va en ninguna: se envuelve en platform/.
// Si el paquete del framework también trae la navegación en una ruta interna, listá solo las rutas internas que usan las
// pantallas, como 'marco/imagen', y no el paquete entero: listar un paquete permite todas sus rutas internas.
const FRAMEWORK_UI = []; // framework de interfaz: solo ui/ y shared/ui
const PERMITIDOS = []; // demás paquetes externos para features y shared
// Con otro alias: un prefijo seguido de una carpeta de la estructura y algo dentro. '@acme/shared' sigue siendo un paquete.
// '$app/' queda afuera: puede nombrar módulos propios de un framework, no la carpeta app/.
const OTRO_ALIAS = /^(?:[^./][^/]*\/|[@~#]|\$(?!app\/))(features|platform|shared|composicion|app)\/./;
const NO_ES_CODIGO = /\.(css|scss|sass|less|styl|json|md|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|mp3|mp4|wav|ogg|webm)(\?.*)?$/i;
const src = resolve(process.argv[2] ?? 'src');
if (!existsSync(src)) {
  console.error(`${src}: la carpeta a verificar no existe`);
  process.exit(1);
}
const carpeta = basename(src);
const archivos = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? archivos(join(dir, e.name))
      : !/\.(test|spec)\.\w+$|\.(md|css|scss|sass|less|styl)$/.test(e.name)
        ? [join(dir, e.name)]
        : [],
  );

// 'features/reparto/ui/X.tsx' → { modulo: 'features/reparto', resto: 'ui/X.tsx' }. Sin módulo: código todavía fuera de la estructura.
function ubicar(ruta) {
  const partes = relative(src, ruta).split(/[\\/]/);
  if (['features', 'platform', 'shared'].includes(partes[0]) && partes.length >= 2)
    return { modulo: partes.slice(0, 2).join('/'), resto: partes.slice(2).join('/') };
  if (['app', 'composicion'].includes(partes[0])) return { modulo: partes[0], resto: partes.slice(1).join('/') };
  return { modulo: null, resto: partes.join('/') };
}

const capa = (resto) => resto.split('/')[0];
// Dentro de una feature las dependencias van hacia dominio. index.ts, que las conecta, puede importar todas.
const CAPAS = {
  dominio: ['dominio'],
  aplicacion: ['aplicacion', 'dominio'],
  infraestructura: ['infraestructura', 'dominio', 'aplicacion'],
  ui: ['ui', 'aplicacion', 'dominio'],
};
// La raíz del módulo o su index. Con módulos nativos el import tiene que nombrar el archivo.
const esIndex = (resto) => /^(index(\.[jt]sx?)?)?$/.test(resto);
const puede = {
  app: () => true,
  composicion: (destino) => destino !== 'app',
  features: (destino) => /^(platform|shared)\//.test(destino),
  platform: () => false,
  shared: (destino) => destino.startsWith('shared/'),
};

// import/export ... from, import '...', import('...') y require('...'). El primer grupo marca `import type`.
// Un `@import` sin `from` es de una hoja de estilos, no de código.
// Cada comentario se lee de una sola forma; si no, una lista de `export` comentada cuelga el chequeo.
const IMPORTS = /(?:\b(?:import|export)\s+(type\s)?(?:[\p{ID_Continue}\s{},*$]|\/\/.*[\r\n]|\/\*(?:(?!\*\/)[\s\S])*\*\/)*?from\s*|(?<!@)\bimport\s*(?:\((?:\s|\/\*(?:(?!\*\/)[\s\S])*\*\/)*)?|\brequire\s*\(\s*)['"]([^'"]+)['"]/gu;
// Las cadenas y los demás comentarios se consumen para que un '/**' dentro de ellos no abra un JSDoc.
const CADENAS_Y_COMENTARIOS = /(["'])(?:\\[\s\S]|(?!\1)[^\\\r\n])*\1|`(?:\\[\s\S]|[^\\`])*`|\/\/.*|\/\*[\s\S]*?\*\//g;

const errores = [];
let hayFeatures = false;
const sinMigrar = [];
for (const archivo of archivos(src)) {
  const codigo = readFileSync(archivo, 'utf8');
  const imports = [...codigo.matchAll(IMPORTS)];
  // Con otra extensión (componentes de un framework) solo cuenta si importa algo: el resto son imágenes, datos y demás.
  if (!/\.[jt]sx?$/.test(archivo) && !imports.length) continue;
  const origen = ubicar(archivo);
  const capaOrigen = origen.modulo?.startsWith('features/') ? capa(origen.resto) : null; // null fuera de una feature
  const esDominio = capaOrigen === 'dominio';
  if (origen.modulo?.startsWith('features/') && origen.resto) {
    hayFeatures = true;
    if (!/^(ui|aplicacion|dominio|infraestructura)\/|^index\.[jt]sx?$/.test(origen.resto))
      errores.push(`${relative(process.cwd(), archivo)}: en una feature solo van index.ts y las capas ui, aplicacion, dominio e infraestructura`);
  }

  const jsdoc = [...codigo.matchAll(CADENAS_Y_COMENTARIOS)].filter(([texto]) => texto.startsWith('/**'));
  for (const { 1: tipo, 2: especificador, index } of imports) {
    const soloTipo = tipo || jsdoc.some((c) => index > c.index && index < c.index + c[0].length);
    const donde = `${relative(process.cwd(), archivo)} → ${especificador}`;
    const error = (motivo) => errores.push(`${donde}: ${motivo}`);

    if (`${especificador}/`.startsWith(`${ALIAS}${carpeta}/`)) {
      error(`el alias ${ALIAS} tiene que apuntar a ${carpeta}; importá sin repetir ${carpeta}/`);
      continue;
    }

    if (!especificador.startsWith(ALIAS) && !especificador.startsWith('.')) {
      const en = (lista) => lista.some((p) => especificador === p || especificador.startsWith(`${p}/`));
      const esUi = capaOrigen === 'ui' || origen.modulo === 'shared/ui';
      // Un archivo de la carpeta pública no es un paquete. Lo que empieza con la carpeta verificada sí se controla.
      const esPublico = especificador.startsWith('/') && NO_ES_CODIGO.test(especificador) && !especificador.startsWith(`/${carpeta}/`);
      if (OTRO_ALIAS.test(especificador)) error(`usá el alias ${ALIAS} o corregilo en el script`);
      else if (esDominio) error('dominio solo importa de su propio dominio');
      else if (!esPublico && /^(features|shared)\//.test(origen.modulo) && !en(PERMITIDOS) && !(esUi && en(FRAMEWORK_UI)))
        error(
          en(FRAMEWORK_UI)
            ? 'el framework de interfaz solo se importa en ui/ y shared/ui'
            : 'paquete no permitido ahí: envolvelo en platform/ o sumalo a una lista del script',
        );
      continue;
    }

    const destino = ubicar(
      especificador.startsWith('.') ? resolve(dirname(archivo), especificador) : join(src, especificador.slice(ALIAS.length)),
    );
    const mismoModulo = destino.modulo === origen.modulo;
    if (esDominio && !(mismoModulo && capa(destino.resto) === 'dominio')) error('dominio solo importa de su propio dominio');

    if (['aplicacion', 'infraestructura'].includes(capaOrigen) && destino.modulo === 'shared/ui') error(`${capaOrigen} no importa shared/ui`);

    if (!destino.modulo) {
      // Por lista de lo que no es código: un punto en el nombre (productos.service) no es una extensión.
      const esCodigo = !NO_ES_CODIGO.test(especificador);
      // Las pantallas viejas viven en app/ y usan código viejo: avisar por cada una taparía lo que importa la estructura nueva.
      if (origen.modulo && origen.modulo !== 'app' && esCodigo) sinMigrar.push(donde);
      continue;
    }
    if (mismoModulo) {
      if (esIndex(destino.resto)) error('un módulo no se importa a sí mismo por su index (ciclo)');
      const permitidas = CAPAS[capaOrigen];
      const hacia = capa(destino.resto);
      // dominio ya se controló arriba
      if (permitidas && !esDominio && hacia in CAPAS && !permitidas.includes(hacia)) error(`${capaOrigen} no importa ${hacia}`);
      if (capaOrigen === 'infraestructura' && hacia === 'aplicacion' && !soloTipo)
        error('infraestructura importa de aplicacion solo tipos (import type)');
      continue;
    }
    if (!esIndex(destino.resto)) error(`import profundo, usá la API pública de ${destino.modulo}`);
    if (capaOrigen === 'aplicacion' && destino.modulo.startsWith('platform/'))
      error('aplicacion no importa platform, llega por un puerto');
    if (capaOrigen === 'ui' && destino.modulo.startsWith('platform/')) error('ui no importa platform');
    if (origen.modulo && !puede[capa(origen.modulo)](destino.modulo))
      error(`${capa(origen.modulo)} no puede depender de ${destino.modulo}`);
  }
}

if (!hayFeatures) errores.push(`${src}: no encontré ninguna feature en features/`);

if (sinMigrar.length) console.log(`Aviso, imports hacia código fuera de la estructura:\n${sinMigrar.join('\n')}`);
if (errores.length) {
  console.error(errores.join('\n'));
  process.exit(1);
}
console.log('Fronteras OK');
