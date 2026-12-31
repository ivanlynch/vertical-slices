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

## Cuándo sirve y qué cuesta

Sirve para arrancar una aplicación completa con decisiones ya tomadas. Ordena por tipo de archivo, así que un cambio del carrito toca `screens/`, `context/` y `services/`.
