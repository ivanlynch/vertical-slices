# Feature-Sliced Design

[Feature-Sliced Design](https://feature-sliced.design/docs/get-started/overview) es un método para ordenar interfaces. Ordena primero en capas, dentro de cada capa por tema y dentro de cada tema por tipo de trabajo. Fuentes: [capas](https://feature-sliced.design/docs/reference/layers) y [slices y segmentos](https://feature-sliced.design/docs/reference/slices-segments).

## Capas

Cada capa solo usa las que están debajo.

```text
src/
  app/        # arranque: rutas, estilos globales
  pages/      # las pantallas
  widgets/    # bloques grandes que se repiten
  features/   # acciones del usuario: aplicar un cupón
  entities/   # cosas del negocio: producto, usuario
  shared/     # lo que no sabe del negocio: botón, cliente del servidor
```

## Dentro de cada tema

```text
ui/       # lo que se ve
api/      # pedidos al servidor
model/    # datos guardados, tipos y reglas
lib/      # ayudas de ese tema
config/   # configuración
```

## Dónde va el carrito

| Pieza | Archivo |
|---|---|
| Pantalla | `pages/carrito/ui/` |
| Fila de producto | `entities/producto/ui/` |
| Botón | `shared/ui/` |
| Hook | en `ui/` o `model/`, según lo que haga |
| Dato guardado | `entities/carrito/model/` |
| Pedido al servidor | `entities/carrito/api/` |
| Tipo | `entities/producto/model/` |
| Constante | en el segmento que la usa |
| Regla del cupón | `features/aplicar-cupon/model/` |
| Prueba | la documentación consultada no lo dice |

Este reparto del carrito es una interpretación: el método deja elegir qué es `entity` y qué es `feature`.

## Qué va y qué no en cada carpeta

La columna «Qué va» resume el uso habitual cuando la documentación solo nombra la carpeta.

| Carpeta | Qué va | Qué no va |
|---|---|---|
| `app/` | arranque, rutas y estilos globales | lógica de un tema |
| `pages/` | una carpeta por pantalla, que arma lo de las capas de abajo | piezas que usan varias pantallas |
| `widgets/` | bloques grandes y completos, como el encabezado | botones sueltos |
| `features/` | una acción del usuario que aporta valor, como aplicar un cupón | todas las acciones: solo las que se reutilizan |
| `entities/` | una cosa del negocio: sus datos, pedidos y vista básica | acciones que combinan varias cosas |
| `shared/` | botones, cliente del servidor, ayudas | nada del negocio |

## El proyecto con el carrito puesto

La tienda ya tiene además el perfil del usuario. Los nombres de archivo son de ejemplo.

```text
src/
  app/
  pages/
    carrito/ui/CarritoPage.tsx           # carrito
    perfil/ui/PerfilPage.tsx             # perfil
  features/
    aplicar-cupon/
      ui/CampoCupon.tsx                  # carrito
      model/cupon.ts
  entities/
    carrito/
      api/guardar.ts
      model/carrito.ts
    producto/
      ui/FilaProducto.tsx
      model/producto.ts
    usuario/                             # perfil
  shared/ui/Boton.tsx                    # los dos
```

## Escenarios

### Agregar la pantalla «Cupones»

1. Crear `pages/cupones/ui/`.
2. Sumar la ruta en `app/`.
3. Reutilizar lo de `entities/` y `features/`; lo nuevo que solo usa esta pantalla queda en la página.

### Cambiar la regla del cupón

1. Editar `features/aplicar-cupon/model/cupon.ts`.
2. Las capas de arriba la usan, así que el resto no cambia mientras la función se llame igual.

## Cuándo sirve y qué cuesta

Sirve en aplicaciones grandes con varios equipos. Define dónde van las reglas, pero pide decidir en qué capa va cada cosa, y un tema como el carrito queda repartido entre varias.
