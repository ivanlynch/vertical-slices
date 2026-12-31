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

## Qué va y qué no en cada carpeta

La columna «Qué va» resume el uso habitual cuando la documentación solo nombra la carpeta.

| Carpeta | Qué va | Qué no va |
|---|---|---|
| `app/` | rutas y armado: junta las features | reglas de un tema |
| `features/x/api/` | un archivo por pedido, con sus tipos y su hook | piezas visuales |
| `features/x/components/` | piezas y vistas de ese tema | piezas que usan otros temas |
| `features/x/stores/` | lo que la aplicación recuerda de ese tema | datos de toda la aplicación |
| `components/` | piezas compartidas | nada que sepa de un tema |
| `hooks/` | hooks compartidos | hooks de un solo tema |
| `lib/` | librerías ya configuradas, como el cliente del servidor | código de un tema |
| `config/` | configuración global | constantes de un tema |
| `utils/` | funciones compartidas | funciones de un solo tema |

## El proyecto con el carrito puesto

La tienda ya tiene además el perfil del usuario. Los nombres de archivo son de ejemplo.

```text
src/
  app/routes/
    carrito.tsx                  # carrito
    perfil.tsx                   # perfil
  components/boton.tsx           # los dos
  lib/api-client.ts              # los dos
  features/
    carrito/
      api/guardar-carrito.ts
      components/fila-producto.tsx
      hooks/use-carrito.ts
      stores/carrito.ts
      types/producto.ts
      utils/cupon.ts
    perfil/
      api/obtener-perfil.ts
      components/
```

## Escenarios

### Agregar la pantalla «Cupones»

1. Crear `features/cupones/` con las carpetas que haga falta.
2. Crear la ruta en `app/routes/cupones.tsx`.
3. Si usa datos del carrito, los junta la ruta: una feature no importa de otra.

### Cambiar la regla del cupón

1. Editar dentro de `features/carrito/`, sin tocar otros temas.
2. La guía no dice en cuál de sus carpetas está: hay que buscarla en `utils/`, `hooks/` o `components/`.

## Cuándo sirve y qué cuesta

Sirve cuando hay varios temas y varias personas. No define un lugar para las reglas del negocio.
