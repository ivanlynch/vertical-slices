# Arquitecturas comunes

Antes de proponer un orden, conviene conocer los que ya se usan. Cada página explica uno, con sus fuentes, y ubica **el mismo carrito** para poder compararlos.

## El carrito de ejemplo

Una tienda necesita un carrito con estas piezas:

1. La pantalla del carrito.
2. La fila de un producto.
3. Un botón, que también usan otras pantallas.
4. Un hook que junta lo que la pantalla muestra.
5. El dato guardado: qué hay en el carrito.
6. El pedido al servidor.
7. El tipo `Producto`.
8. Una constante: la cantidad máxima.
9. La regla del cupón.
10. La prueba de esa regla.

## Las arquitecturas

| Arquitectura | Ordena primero por | Dónde van las pantallas |
|---|---|---|
| [Proyectos antiguos](./antiguos) | tipo de archivo | `src/Containers/` o `src/screens/` |
| [Expo](./expo) | tipo de archivo | `src/app/`, o `src/screens/` si crecen |
| [Ignite](./ignite) | tipo de archivo | `app/screens/` |
| [bulletproof-react](./bulletproof-react) | tema (feature) | `src/app/routes/` |
| [Feature-Sliced Design](./feature-sliced) | capa y después tema | `src/pages/` |
