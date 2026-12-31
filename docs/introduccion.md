# Introducción

Vertical slices es una forma de ordenar el código de una aplicación con pantallas. Parte del orden que ya conocés y le agrega lo que falta cuando el proyecto crece. El ejemplo es una tienda.

## 1. Cómo empieza un proyecto

Las plantillas ordenan por tipo de archivo. La de [Expo](https://docs.expo.dev/router/reference/src-directory/), por ejemplo, trae esto:

```text
src/
  app/            # las rutas
  components/     # las piezas visuales
  constants/
  hooks/          # la lógica que usan las piezas
```

Para empezar está bien: es poco código y todo se encuentra rápido.

## 2. Qué pasa cuando crece

Querés agregar un cupón de descuento al carrito. Lo resaltado es lo que tenés que tocar:

<div class="capas">
  <div class="fila">
    <div class="caja"><b>app/</b><span class="toca">carrito</span><span>catálogo</span></div>
    <div class="caja"><b>components/</b><span class="toca">carrito</span><span>catálogo</span></div>
    <div class="caja"><b>hooks/</b><span class="toca">carrito</span><span>catálogo</span></div>
  </div>
</div>

Un solo cambio queda repartido en tres carpetas, mezclado con cosas que no tienen que ver.

## 3. Agrupar por tema

La respuesta conocida es agrupar por **lo que el usuario hace**. Cada grupo es una **feature**. [bulletproof-react](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md) lo propone así:

```text
src/
  app/              # rutas y armado de la aplicación
  components/       # lo compartido
  hooks/
  lib/
  features/
    carrito/
      api/          # pedidos al servidor
      components/
      hooks/
    catalogo/
```

El cupón ahora se agrega dentro de `carrito/`. Además, pide que una feature no use el código de otra y que se junten en `app/`. Vertical slices conserva todo esto.

## 4. Dónde van las reglas

«El cupón no vale para compras chicas» es una regla de la tienda. La guía de bulletproof-react no define una carpeta para las reglas ni para los pasos de cada acción, así que suelen terminar dentro de un componente o de un hook. Para probarlas ahí hay que montar la pantalla o simular el servidor.

Vertical slices agrega `logica/`:

```text
features/
  carrito/
    api/            # pedidos al servidor
    components/     # pantallas y piezas
    hooks/          # conectan la pantalla con la lógica
    logica/         # reglas y pasos de cada acción
```

El código de `logica/` no conoce la pantalla ni la red. Lo que necesita de afuera lo recibe como parámetro:

```ts
export async function aplicarCupon(
  total: number,
  codigo: string,
  buscar: (codigo: string) => Promise<number>,
) {
  if (total < 1000) return total
  return total - (await buscar(codigo))
}
```

El hook le pasa la función de `api/`. La prueba le pasa una de mentira, y la regla se prueba sola:

```ts
// compra chica: el cupón no vale y devuelve 500
await aplicarCupon(500, 'VERANO', async () => 100)
```

## 5. Qué se usa desde afuera

bulletproof-react recomienda importar cada archivo directamente. Así, cualquier archivo de una feature se puede usar desde `app/`, y moverlo puede romper a quien lo usaba.

Vertical slices agrega un `index.ts` por feature, con lo único que se puede usar desde afuera. Lo demás se cambia con libertad. El costo: con algunas herramientas de armado, como Vite, estos archivos pueden agrandar la aplicación. Por eso bulletproof-react los desaconseja.

## 6. Cuando una feature necesita a otra

El carrito necesita saber el stock, que es del catálogo. El carrito no lo importa: lo pide como parámetro, igual que en el paso 4. `app/`, que conoce a las dos, se lo entrega.

<div class="capas">
  <div class="fila">
    <div class="caja feature"><b>carrito/</b>1. Pide: «una función que diga el stock».</div>
    <div class="caja"><b>app/</b>2. Toma la función del catálogo y se la pasa al carrito.</div>
    <div class="caja feature"><b>catalogo/</b>3. Ofrece en su <code>index.ts</code>: «consultar stock».</div>
  </div>
</div>

## Cuándo conviene

Cuando la aplicación tiene varios temas que cambian por separado, o trabaja en ella más de una persona o agente. En una de una o dos pantallas que no va a crecer, alcanza con el orden de la plantilla.

Seguí con [las capas](./capas), que muestra el código de cada carpeta.
