# Instrucciones para agentes

## Qué es este repositorio

Define una arquitectura, no una guía de un framework. Ni la skill, ni el chequeo, ni la documentación nombran uno ni usan su API: lo que cambia según el framework lo resuelve quien aplica la arquitectura.

Cada regla se escribe en un solo lugar, `skills/aplicar-vertical-slices/`. Las páginas de reglas y de ejemplos de `docs/` incluyen esos archivos; no copies su contenido.

La web se escribe en español y se traduce al inglés (`docs/en/`) y al portugués de Brasil (`docs/pt/`). Cada traducción guarda en `fuente` el id de git del texto que tradujo, y `node docs/traducciones.mjs` avisa cuáles quedaron viejas y qué cambió. Se actualizan en un commit aparte: un cambio en la skill o en las páginas en español no las toca. Los nombres de carpetas y de código no se traducen, porque son los que busca el chequeo de fronteras.

## Git

- Todo cambio entra a `main` por pull request, y la mergea el usuario.
- Ramas, commits y títulos de pull request siguen Conventional Commits, en español: `feat/nombre-corto`, `fix(aplicar-vertical-slices): descripción`.
- Los commits usan la identidad de git ya configurada, sin coautoría de agentes.

## Datos sensibles

Ningún archivo, issue ni pull request puede tener secretos, emails reales ni datos que identifiquen a la empresa donde trabaja el usuario. Los ejemplos usan nombres genéricos.

## Texto

Español claro, sin jerga innecesaria. Conciso significa sacar lo repetido, no comprimir una oración hasta que cueste leerla. Una instrucción no puede contradecir a otra ni pedir algo que todavía no existe.

## Antes de terminar un cambio

Corré `npm test` y `npm run docs:build`, y revisá con `git diff --check` y `git status --short` que solo cambió lo previsto.
