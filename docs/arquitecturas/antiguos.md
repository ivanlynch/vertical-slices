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

## Cuándo sirve y qué cuesta

Sirve en aplicaciones chicas y es fácil de entender. Al crecer, `Components/` junta las piezas de todos los temas y un cambio del carrito toca varias carpetas.
