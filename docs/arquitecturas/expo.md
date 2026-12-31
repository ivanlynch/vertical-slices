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

## Qué va y qué no en cada carpeta

La columna «Qué va» resume el uso habitual cuando la documentación solo nombra la carpeta.

| Carpeta | Qué va | Qué no va |
|---|---|---|
| `app/` | un archivo por ruta: el nombre del archivo es la dirección | piezas, hooks y ayudas: Expo dice que `app/` es solo para rutas |
| `screens/` | el contenido de una pantalla grande y las piezas que solo ella usa | rutas |
| `components/` | piezas visuales reutilizables: botón, tarjeta | pantallas |
| `hooks/` | funciones `use...` que las piezas comparten: estado, tema, datos | piezas visuales |
| `constants/` | valores fijos: colores, medidas, límites | valores que cambian mientras se usa la app |
| `utils/` | funciones chicas sin pantalla: formatear fechas o precios | hooks |
| `server/` | ayudas del código que corre en el servidor | código de la aplicación |

## El proyecto con el carrito puesto

La tienda ya tiene además el perfil del usuario. Los nombres de archivo son de ejemplo.

```text
src/
  app/
    carrito.tsx              # carrito: devuelve screens/carrito
    perfil.tsx               # perfil
  screens/
    carrito/
      index.tsx              # carrito
      fila-producto.tsx      # carrito
    perfil.tsx               # perfil
  components/button.tsx      # los dos
  hooks/
    use-carrito.ts           # carrito
    use-perfil.ts            # perfil
  constants/limites.ts       # carrito
  utils/
    cupon.ts                 # carrito
    cupon.test.ts
```

## Escenarios

### Agregar la pantalla «Cupones»

1. Crear `app/cupones.tsx`: con eso la ruta ya existe.
2. Si la pantalla crece, mover el contenido a `screens/cupones.tsx`.
3. Si necesita un hook, va en `hooks/`, junto a los de todos los temas.

### Cambiar la regla del cupón

1. Editar donde la hayan puesto, en este ejemplo `utils/cupon.ts`.
2. Actualizar `utils/cupon.test.ts`.
3. Nada en la estructura impide que otra parte de la regla esté en `hooks/use-carrito.ts`: hay que revisarlo.

## Cuándo sirve y qué cuesta

Sirve para empezar. Todos los hooks, constantes y piezas de todos los temas comparten carpeta, así que para entender el carrito hay que buscar en varias.
