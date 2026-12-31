# bulletproof-react

[bulletproof-react](https://github.com/alan2207/bulletproof-react) es una guía para aplicaciones React. Sus ejemplos son web, pero el orden sirve igual en React Native. Fuente: [estructura del proyecto](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md).

## Carpetas

```text
src/
  app/            # arranca la aplicación
    routes/       # las pantallas
  assets/         # imágenes y letras
  components/     # piezas que usa toda la aplicación
  config/         # configuración
  features/       # un tema por carpeta
    discussions/
      api/        # un archivo por pedido
      components/ # piezas de este tema
  hooks/          # hooks compartidos
  lib/            # librerías ya configuradas
  stores/         # datos guardados de toda la aplicación
  testing/        # ayudas para las pruebas
  types/          # tipos compartidos
  utils/          # funciones compartidas
```

Una feature puede tener además `assets/`, `hooks/`, `stores/`, `types/` y `utils/`. Solo se crean las que hacen falta. El ejemplo completo está [en el repositorio](https://github.com/alan2207/bulletproof-react/tree/master/apps/react-vite/src/features/discussions).

## Reglas

- Una feature no importa de otra: se juntan en `app/`.
- Lo compartido no importa de las features, y las features no importan de `app/`.
- Cada archivo se importa directo, sin un `index.ts` en el medio.

## Dónde va el carrito

| Pieza | Archivo |
|---|---|
| Pantalla | `app/routes/carrito.tsx` |
| Fila de producto | `features/carrito/components/` |
| Botón | `components/` |
| Hook | `features/carrito/hooks/` |
| Dato guardado | `features/carrito/stores/` |
| Pedido al servidor | `features/carrito/api/` |
| Tipo | `features/carrito/types/` |
| Constante | la guía no lo dice |
| Regla del cupón | la guía no lo dice; suele ir en `utils/` o en un hook |
| Prueba | junto a lo que prueba, en `__tests__/` |

## Cuándo sirve y qué cuesta

Sirve cuando hay varios temas y varias personas. No define un lugar para las reglas del negocio.
