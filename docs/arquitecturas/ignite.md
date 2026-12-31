# Ignite

[Ignite](https://github.com/infinitered/ignite) es una plantilla de React Native de Infinite Red, con navegación, temas e idiomas ya armados. Fuentes: [la carpeta `app`](https://github.com/infinitered/ignite/tree/master/boilerplate/app) y [la guía](https://docs.infinite.red/ignite-cli/Guide/).

## Carpetas

```text
app/
  components/   # piezas visuales: Button, Card, Header
  config/       # configuración
  context/      # datos compartidos entre pantallas
  devtools/     # ayudas para desarrollar
  i18n/         # textos por idioma
  navigators/   # qué pantalla sigue a cuál
  screens/      # las pantallas
  services/api/ # pedidos al servidor
  theme/        # colores, tamaños y letras
  utils/        # funciones sueltas
  app.tsx
```

## Dónde va el carrito

| Pieza | Archivo |
|---|---|
| Pantalla | `screens/CarritoScreen.tsx` |
| Fila de producto | `components/`, o `screens/CarritoScreen/` si solo la usa esa pantalla |
| Botón | `components/Button.tsx` |
| Hook | no hay carpeta prevista |
| Dato guardado | `context/` |
| Pedido al servidor | `services/api/` |
| Tipo | la guía no lo dice |
| Constante | la guía solo dice que las de estilo van junto a la pieza |
| Regla del cupón | la guía no lo dice; suele ir en `utils/` |
| Prueba | al lado del archivo, como `Text.test.tsx` |

## Qué va y qué no en cada carpeta

La columna «Qué va» resume el uso habitual cuando la documentación solo nombra la carpeta.

| Carpeta | Qué va | Qué no va |
|---|---|---|
| `screens/` | las pantallas | piezas que usan varias pantallas |
| `components/` | piezas visuales compartidas | pantallas, pedidos al servidor |
| `navigators/` | qué pantallas hay y cómo se pasa de una a otra | lo que se ve dentro de cada pantalla |
| `context/` | datos que varias pantallas leen y cambian | datos de una sola pantalla |
| `services/api/` | el cliente del servidor y sus pedidos | nada visual |
| `theme/` | colores, medidas, letras | textos |
| `i18n/` | los textos, por idioma | estilos |
| `config/` | valores según el entorno, como la dirección del servidor | datos del usuario |
| `utils/` | funciones sueltas sin pantalla | piezas visuales |

## El proyecto con el carrito puesto

La tienda ya tiene además el perfil del usuario. Los nombres de archivo son de ejemplo.

```text
app/
  screens/
    CarritoScreen/
      CarritoScreen.tsx      # carrito
      FilaProducto.tsx       # carrito
    PerfilScreen.tsx         # perfil
  components/Button.tsx      # los dos
  navigators/AppNavigator.tsx
  context/
    CarritoContext.tsx       # carrito
    PerfilContext.tsx        # perfil
  services/api/              # pedidos de los dos
  utils/
    cupon.ts                 # carrito
    cupon.test.ts
```

## Escenarios

### Agregar la pantalla «Cupones»

1. Crear `screens/CuponesScreen.tsx`.
2. Sumarla en `navigators/AppNavigator.tsx`.
3. Agregar el pedido en `services/api/` y los textos en `i18n/`.

### Cambiar la regla del cupón

1. Editar `utils/cupon.ts` y su prueba, si se puso ahí.
2. Revisar `context/CarritoContext.tsx`, que también puede tener parte de la regla.

## Cuándo sirve y qué cuesta

Sirve para arrancar una aplicación completa con decisiones ya tomadas. Ordena por tipo de archivo, así que un cambio del carrito toca `screens/`, `context/` y `services/`.
