# Vertical slices

Vertical slices es una forma de ordenar el código de una aplicación con pantallas. El código se agrupa por **feature**, que es cada cosa que hace el usuario, como usar el carrito o mirar el catálogo.

## Problema que resuelve

Muchos proyectos agrupan por tipo de archivo. Para cambiar algo del carrito hay que tocar varias carpetas:

```text
app/
  PantallaCarrito     # carrito
  PantallaCatalogo
components/
  FilaCarrito         # carrito
  TarjetaProducto
hooks/
  useCarrito          # carrito
  useCatalogo
```

## Estructura

Con vertical slices, lo de cada feature queda junto:

```text
app/              # rutas y armado
features/
  carrito/
    components/   # pantallas y piezas
    hooks/        # unen pantalla y lógica
    logica/       # reglas y pasos
    api/          # pedidos al servidor
    index.ts      # lo que se expone
  catalogo/
```

Una feature no importa a otra. Si necesita algo de ella, lo pide como parámetro y `app/` se lo entrega.

## Ventajas y costos

| Ventaja | Costo |
|---|---|
| Un cambio queda en una carpeta. | Hay que decidir a qué feature pertenece cada cosa. |
| Las reglas se prueban sin pantalla ni servidor. | Hay que pasar las dependencias como parámetros. |
| Lo interno de una feature se cambia sin romper a quien la usa. | El `index.ts` puede agrandar la aplicación con herramientas como Vite. |

En una aplicación de una o dos pantallas que no va a crecer, no conviene: alcanza con ordenar por tipo de archivo.

## Instalar la skill

La skill le enseña la arquitectura a un asistente de programación:

```bash
npx skills add ivanlynch/vertical-slices
```

::: warning Versión de la skill
La skill y su chequeo todavía usan las carpetas anteriores (`ui/`, `aplicacion/`, `dominio/` e `infraestructura/`), igual que las páginas Capas, Reglas y Ejemplos.
:::

## Seguir leyendo

- [Introducción](./introduccion): cómo se llega a esta estructura, paso a paso.
- [Arquitecturas comunes](./arquitecturas/): otras formas de ordenar el mismo carrito.
- [Empezar](./empezar): cómo aplicarla en un proyecto.
