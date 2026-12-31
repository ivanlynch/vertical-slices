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

## Cuándo sirve y qué cuesta

Sirve en aplicaciones grandes con varios equipos. Define dónde van las reglas, pero pide decidir en qué capa va cada cosa, y un tema como el carrito queda repartido entre varias.
