# Introducción

Vertical slices es una forma de ordenar el código de una aplicación con pantallas. Esta página la explica desde cero, con un ejemplo: una tienda.

## 1. El problema

Muchos proyectos se ordenan por tipo de archivo. Las pantallas van en una carpeta, lo que la aplicación recuerda (el estado) en otra y las llamadas al servidor en otra.

Querés agregar un cupón de descuento al carrito. Lo resaltado es lo que tenés que tocar:

<div class="capas">
  <div class="fila">
    <div class="caja"><b>pantallas/</b><span class="toca">carrito</span><span>catálogo</span></div>
    <div class="caja"><b>estado/</b><span class="toca">carrito</span><span>catálogo</span></div>
    <div class="caja"><b>servicios/</b><span class="toca">carrito</span><span>catálogo</span></div>
  </div>
</div>

Un solo cambio queda repartido en tres carpetas, mezclado con cosas que no tienen que ver.

## 2. La idea

Ordenar primero por **lo que el usuario hace**. Los mismos archivos, agrupados de otra manera:

<div class="capas">
  <div class="fila">
    <div class="caja toca-caja"><b>carrito/</b><span>pantallas</span><span>estado</span><span>servicios</span></div>
    <div class="caja"><b>catalogo/</b><span>pantallas</span><span>estado</span><span>servicios</span></div>
  </div>
</div>

El cupón ahora se agrega en una sola carpeta. Cada una de estas carpetas es una **feature**.

| Aplicación | Features posibles |
|---|---|
| Tienda | `catalogo`, `carrito`, `pagos` |
| Turnos médicos | `agenda`, `reservas`, `historia-clinica` |
| Tareas en equipo | `tareas`, `comentarios`, `notificaciones` |

## 3. Qué hay dentro de una feature

Cuatro carpetas, cada una con un solo trabajo. Cada flecha se lee «usa».

<div class="capas angosta">
  <div class="caja"><b>ui/</b>Las pantallas. «El botón Agregar».</div>
  <div class="flecha">↓ usa</div>
  <div class="caja"><b>aplicacion/</b>Los pasos de cada acción. «Consultar el stock, decidir y guardar».</div>
  <div class="flecha">↓ usa</div>
  <div class="caja feature"><b>dominio/</b>Las reglas del negocio. «No se vende más de lo que hay».</div>
  <div class="flecha">↑ usa</div>
  <div class="caja"><b>infraestructura/</b>La conexión con afuera. «Enviar el carrito al servidor».</div>
</div>

Las reglas están en el centro y no usan nada de lo demás. Por eso se prueban solas, sin pantalla y sin servidor.

Falta una cosa: `aplicacion/` tiene que guardar, pero no usa `infraestructura/`. En cambio declara lo que necesita, «algo que sepa guardar un carrito», e `infraestructura/` lo cumple. Esa declaración es un **puerto**. Así, para probar los pasos, se le pasa un guardado de mentira.

## 4. Cómo se ayudan dos features

El carrito necesita saber cuánto stock hay, y ese dato es del catálogo. Una feature nunca usa el código de otra. El carrito declara otro puerto, y lo conecta una parte que conoce a las dos: la **composición**.

<div class="capas">
  <div class="fila">
    <div class="caja feature"><b>carrito/</b>1. Declara: «necesito el stock».</div>
    <div class="caja"><b>composicion/</b>2. Le pide el dato al catálogo y se lo entrega al carrito.</div>
    <div class="caja feature"><b>catalogo/</b>3. Ofrece: «consultar stock».</div>
  </div>
</div>

Si el catálogo cambia por dentro, el carrito no se entera.

## 5. El proyecto entero

Cada fila puede usar las de abajo, nunca las de arriba.

<div class="capas">
  <div class="caja"><b>app/</b>Arranca la aplicación y decide qué pantalla se abre.</div>
  <div class="flecha">↓</div>
  <div class="caja"><b>composicion/</b>Conecta las features.</div>
  <div class="flecha">↓</div>
  <div class="fila">
    <div class="caja feature"><b>features/<wbr>carrito</b></div>
    <div class="caja feature"><b>features/<wbr>catalogo</b></div>
    <div class="caja feature"><b>features/<wbr>pagos</b></div>
  </div>
  <div class="flecha">↓</div>
  <div class="fila">
    <div class="caja"><b>platform/</b>Lo técnico que usan todas: red, almacenamiento, cámara.</div>
    <div class="caja"><b>shared/</b>Lo visual que usan todas: un botón, un campo de texto.</div>
  </div>
</div>

Entre las features no hay flechas: no se usan entre sí.

En carpetas queda así. Cada una se crea cuando tiene su primer archivo.

```text
src/
  app/
  composicion/
  features/
    carrito/
      index.ts           # lo único visible afuera
      ui/
      aplicacion/
      dominio/
      infraestructura/
    catalogo/
  platform/
  shared/
```

## Cuándo conviene

Cuando la aplicación tiene varios temas que cambian por separado, o trabaja en ella más de una persona o agente. En una de una o dos pantallas que no va a crecer, cuesta más de lo que da.

Seguí con [las capas](./capas), que muestra el código de cada carpeta.
