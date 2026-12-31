# Expo

Es lo que trae un proyecto nuevo de Expo. Fuentes: [el directorio `src`](https://docs.expo.dev/router/reference/src-directory/), [la plantilla](https://github.com/expo/expo/tree/main/templates/expo-template-default) y [la guía de carpetas](https://expo.dev/blog/expo-app-folder-structure-best-practices).

## Un proyecto recién creado

Desde el SDK 55:

```text
src/
  app/          # las rutas: cada archivo es una pantalla
  components/   # piezas visuales reutilizables
  constants/
  hooks/
```

## Antes: sin `src`

Hasta el SDK 54 las mismas carpetas estaban en la raíz. [Plantilla del SDK 52](https://github.com/expo/expo/tree/sdk-52/templates/expo-template-default):

```text
app/  assets/  components/  constants/  hooks/  scripts/
```

## Cuando crece

La [guía de Expo](https://expo.dev/blog/expo-app-folder-structure-best-practices) agrega carpetas:

```text
src/
  app/          # solo rutas
    api/        # código que corre en el servidor
  screens/      # el contenido de cada pantalla; la ruta solo lo devuelve
  components/
  hooks/
  utils/        # funciones chicas: formatear fechas, convertir monedas
  server/       # ayudas del código de app/api/
```

## Dónde va el carrito

| Pieza | Archivo |
|---|---|
| Pantalla | `app/carrito.tsx`, o `screens/carrito/` con la ruta devolviéndola |
| Fila de producto | `components/`, o dentro de `screens/carrito/` si solo la usa esa pantalla |
| Botón | `components/button.tsx` |
| Hook | `hooks/use-carrito.ts` |
| Dato guardado | la guía no lo dice |
| Pedido al servidor | la guía no lo dice (`app/api/` es el lado del servidor) |
| Tipo | la guía no lo dice |
| Constante | `constants/` |
| Regla del cupón | la guía no lo dice; suele ir en `utils/` o en el hook |
| Prueba | al lado del archivo que prueba |

## Cuándo sirve y qué cuesta

Sirve para empezar. Todos los hooks, constantes y piezas de todos los temas comparten carpeta, así que para entender el carrito hay que buscar en varias.
