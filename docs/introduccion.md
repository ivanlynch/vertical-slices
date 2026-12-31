# Introducción

Vertical slices es una forma de organizar una aplicación con interfaz, web, móvil o de escritorio, según lo que el usuario hace: repartir pedidos, seguir una ubicación o chatear. Cada uno de esos temas es una **feature**, que tiene adentro sus pantallas, sus reglas, su estado y sus datos.

Una feature expone una única API pública, que en JavaScript y TypeScript es su `index.ts`, y nunca importa otra feature. Así, un cambio queda en un lugar y se sabe de antemano qué puede romper.

El repositorio trae además una skill para que un asistente de programación [aplique la arquitectura](./empezar) y un script que falla cuando un import cruza una frontera.

## Las piezas

<div class="capas">
  <div class="caja"><b>app/</b>El punto de entrada: arranque, rutas y navegación.</div>
  <div class="flecha" aria-hidden="true">↓</div>
  <div class="caja"><b>composicion/</b>El único lugar que conoce a todas las features. Conecta lo que una necesita con lo que otra ofrece.</div>
  <div class="flecha" aria-hidden="true">↓</div>
  <div class="fila">
    <div class="caja feature"><b>features/<wbr>reparto</b>La ruta del día y sus pedidos.</div>
    <div class="caja feature"><b>features/<wbr>seguimiento</b>La ubicación mientras se reparte.</div>
    <div class="caja feature"><b>features/<wbr>chat-<wbr>consumidor</b>Los mensajes con quien recibe.</div>
  </div>
  <div class="flecha" aria-hidden="true">↓</div>
  <div class="fila">
    <div class="caja"><b>platform/</b>Capacidades técnicas, sin negocio: ubicación, red, navegación.</div>
    <div class="caja"><b>shared/</b>Componentes visuales y un store genérico, sin palabras del negocio.</div>
  </div>
</div>

Los imports solo van hacia abajo. Entre las features no hay ninguno, ni siquiera de tipos.

## Dentro de una feature

```text
features/reparto/
  index.ts      # lo único que se puede importar desde afuera
  ui/           # pantallas y componentes propios
  model/        # reglas puras, casos de uso, estado y contratos
  data/         # backend y plataforma
```

`ui` usa `model` y `model` usa `data`. El framework de interfaz aparece solo en `ui/`: las reglas y los casos de uso no saben con qué se dibuja la pantalla, y por eso se pueden probar sin ella. La página de [capas](./capas) explica qué hace cada una, con un caso de punta a punta.

## Cómo colaboran dos features

El chat solo permite escribir mientras el pedido está abierto, y ese dato es de reparto. En vez de importar reparto, el chat declara lo que necesita con sus propias palabras:

```ts
// features/chat-consumidor/model/dependencias.ts
export interface DependenciasChat {
  pedidoAbierto(pedidoId: string): Promise<boolean>;
}
```

La composición, que conoce a las dos, cumple ese contrato con lo que reparto hace público:

```ts
// composicion/dependencias.ts
import { cargarRuta, pedidoAbierto } from '@/features/reparto';
import type { DependenciasChat } from '@/features/chat-consumidor';

export const dependenciasChat: DependenciasChat = {
  async pedidoAbierto(pedidoId) {
    await cargarRuta();
    return pedidoAbierto(pedidoId);
  },
};
```

Si mañana reparto cambia por dentro, el chat no se entera. Si se borra, lo único que hay que corregir es la composición y la ruta que lo mostraba.

## Cuándo conviene

Conviene cuando la aplicación tiene varios temas que cambian por motivos distintos, o cuando trabaja en ella más de una persona o más de un agente a la vez.

Tiene un costo: cada colaboración entre features suma un contrato y una línea en la composición. En una aplicación de una o dos pantallas que no va a crecer, ese trabajo no se recupera.

Las [capas](./capas) se explican una por una en su página, las [reglas](./reglas) dicen el porqué de cada decisión y los [ejemplos](./ejemplos) muestran el código completo de estas piezas.
