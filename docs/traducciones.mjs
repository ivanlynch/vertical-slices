// Avisa qué traducciones quedaron viejas. Cada una guarda en `fuente` el id de git del texto en español que tradujo.
// Uso, desde la raíz: node docs/traducciones.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const REFERENCIAS = 'skills/aplicar-vertical-slices/references';
const FUENTES = {
  index: 'docs/index.md',
  introduccion: 'docs/introduccion.md',
  capas: 'docs/capas.md',
  empezar: 'docs/empezar.md',
  reglas: `${REFERENCIAS}/reglas.md`,
  ejemplos: `${REFERENCIAS}/ejemplos.md`,
};
// Títulos, bloques de código y filas de tablas: si la cantidad cambia, a la traducción le falta o le sobra una parte.
const forma = (texto) => [/^#+ /gm, /^```/gm, /^\|/gm].map((r) => texto.match(r)?.length ?? 0).join('/');

const viejas = [];
for (const idioma of ['en', 'pt'])
  for (const [pagina, fuente] of Object.entries(FUENTES)) {
    const traduccion = `docs/${idioma}/${pagina}.md`;
    const id = execFileSync('git', ['hash-object', fuente], { encoding: 'utf8' }).trim();
    const texto = existsSync(traduccion) ? readFileSync(traduccion, 'utf8') : '';
    const anterior = texto.match(/^fuente: (\w+)$/m)?.[1];
    if (!anterior) viejas.push(`${traduccion}: falta traducir ${fuente}, con fuente: ${id}`);
    else if (anterior !== id) viejas.push(`${traduccion}: cambió ${fuente}, ver git diff ${anterior} ${id}, y poner fuente: ${id}`);
    else if (forma(texto) !== forma(readFileSync(fuente, 'utf8')))
      viejas.push(`${traduccion}: no tiene los mismos títulos, bloques de código o filas de tablas que ${fuente}`);
  }
if (viejas.length) {
  console.error(viejas.join('\n'));
  process.exit(1);
}
console.log('Traducciones al día');
