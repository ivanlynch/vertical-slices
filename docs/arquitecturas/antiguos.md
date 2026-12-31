# Proyectos antiguos

Antes de que las rutas salieran de los archivos (Expo Router), la navegación se escribía a mano y cada equipo elegía sus carpetas. Un ejemplo muy usado es [react-native-boilerplate](https://github.com/thecodingmachine/react-native-boilerplate), de TheCodingMachine.

## Versión 3: `Containers` y `Components`

[Ver en el repositorio](https://github.com/thecodingmachine/react-native-boilerplate/tree/v3.0.0/template/src)

```text
src/
  Assets/          # imágenes
  Components/      # piezas visuales reutilizables
  Config/          # configuración
  Containers/      # las pantallas
  Navigators/      # qué pantalla sigue a cuál
  Services/        # pedidos al servidor, por tema
  Store/           # datos guardados de toda la aplicación, por tema
  Theme/           # colores, tamaños y letras
  Translations/    # textos por idioma
  App.js
```

## Versión 4: aparece `screens`

[Ver en el repositorio](https://github.com/thecodingmachine/react-native-boilerplate/tree/v4.0.0/template/src). `Containers` pasa a llamarse `screens`, los nombres van en minúscula y aparece `types/`.

```text
src/
  components/  navigators/  screens/  services/  theme/  translations/  types/
  App.tsx
```

## Dónde va el carrito (versión 3)

| Pieza | Archivo |
|---|---|
| Pantalla | `Containers/Carrito/` |
| Fila de producto | `Components/` |
| Botón | `Components/` |
| Hook | no hay carpeta prevista |
| Dato guardado | `Store/Carrito/` |
| Pedido al servidor | `Services/Carrito/` |
| Tipo y constante | no hay carpeta prevista |
| Regla del cupón | no hay carpeta prevista |
| Prueba | la estructura no lo dice |

## Qué va y qué no en cada carpeta

La columna «Qué va» resume el uso habitual cuando la documentación solo nombra la carpeta.

| Carpeta | Qué va | Qué no va |
|---|---|---|
| `Containers/` | una carpeta por pantalla: arma la vista y pide los datos | piezas que usan varias pantallas |
| `Components/` | piezas visuales que se repiten | pantallas, pedidos al servidor |
| `Navigators/` | el orden de las pantallas y cómo se pasa de una a otra | lo que se ve dentro de cada pantalla |
| `Services/` | las funciones que hablan con el servidor | nada visual |
| `Store/` | lo que la aplicación recuerda y cómo cambia | datos que usa una sola pantalla por un momento |
| `Theme/` | colores, tamaños, letras | textos |
| `Translations/` | los textos, un archivo por idioma | estilos |

## El proyecto con el carrito puesto

La tienda ya tiene además el perfil del usuario. Los nombres de archivo son de ejemplo.

```text
src/
  Components/
    Boton.js
    FilaProducto.js          # carrito
    Avatar.js                # perfil
  Containers/
    Carrito/index.js         # carrito
    Perfil/index.js          # perfil
  Navigators/Main.js         # los dos
  Services/
    Carrito/guardar.js       # carrito
    User/fetchOne.js         # perfil
  Store/
    Carrito/AgregarProducto.js
    User/FetchOne.js
  Theme/
  Translations/
```

## Escenarios

### Agregar la pantalla «Cupones»

1. Crear `Containers/Cupones/index.js`.
2. Sumarla en `Navigators/Main.js`.
3. Si pide datos, crear `Services/Cupones/` y `Store/Cupones/`.
4. Sus textos van en `Translations/`.

### Cambiar la regla del cupón

1. Buscar dónde quedó: la estructura no lo define. Suele estar en `Store/Carrito/` o en `Containers/Carrito/`.
2. Si la regla está en la pantalla, para probarla hay que montar la pantalla.

## Cuándo sirve y qué cuesta

Sirve en aplicaciones chicas y es fácil de entender. Al crecer, `Components/` junta las piezas de todos los temas y un cambio del carrito toca varias carpetas.
