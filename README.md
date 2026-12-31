# Vertical slices

Una arquitectura para aplicaciones con interfaz, web, móviles o de escritorio, organizada por lo que el usuario hace y no por tipo de archivo, con Clean Architecture dentro de cada feature. No depende de ningún framework.

Este repositorio tiene tres cosas:

- **La skill** [`aplicar-vertical-slices`](skills/aplicar-vertical-slices/SKILL.md), para que un asistente de programación aplique la arquitectura en tu proyecto.
- **El chequeo de fronteras** [`check-boundaries.mjs`](skills/aplicar-vertical-slices/assets/check-boundaries.mjs), un script sin dependencias que falla cuando un import rompe una regla. Sirve para JavaScript y TypeScript.
- **La documentación**, en [vertical-slices.ilynch.dev](https://vertical-slices.ilynch.dev). Está en español, inglés y portugués, sale de [`docs/`](docs/) y se publica sola con cada cambio en `main`.

## Instalar la skill

```bash
npx skills add ivanlynch/vertical-slices
```

## Trabajar en este repositorio

```bash
npm install
npm test            # tests del chequeo de fronteras
npm run docs:dev    # documentación en local
```

Las páginas de reglas y de ejemplos de la documentación se generan desde `skills/aplicar-vertical-slices/references/`: se editan ahí. Las traducciones están en `docs/en/` y `docs/pt/`, y `node docs/traducciones.mjs` avisa cuáles quedaron viejas.
