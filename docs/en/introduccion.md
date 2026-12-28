---
fuente: 3cafc7466af6c531572a9ec5eafa3c550678c5d7
---

# Introduction

In a project organized by file type, with all the screens in one folder, all the services in another, and all the state in another, a small change touches several folders and you don't know in advance what else might break.

This architecture slices the other way: each **feature** owns something the user does and holds everything needed for it. It exposes a single public API, which in JavaScript and TypeScript is its `index.ts`, and never imports another feature.

## The pieces

<div class="capas">
  <div class="caja"><b>app/</b>The entry point: startup, routes, and navigation.</div>
  <div class="flecha" aria-hidden="true">↓</div>
  <div class="caja"><b>composicion/</b>The only place that knows all the features. It connects what one needs with what another offers.</div>
  <div class="flecha" aria-hidden="true">↓</div>
  <div class="fila">
    <div class="caja feature"><b>features/<wbr>reparto</b>The day's route and its orders.</div>
    <div class="caja feature"><b>features/<wbr>seguimiento</b>The location while delivering.</div>
    <div class="caja feature"><b>features/<wbr>chat-<wbr>consumidor</b>The messages with the recipient.</div>
  </div>
  <div class="flecha" aria-hidden="true">↓</div>
  <div class="fila">
    <div class="caja"><b>platform/</b>Technical capabilities, with no business logic: location, network, navigation.</div>
    <div class="caja"><b>shared/</b>Visual components and a generic store, with no business vocabulary.</div>
  </div>
</div>

Imports only go downward. There are none between features, not even type imports.

## Inside a feature

```text
features/reparto/
  index.ts      # the only thing that can be imported from outside
  ui/           # its own screens and components
  model/        # pure rules, use cases, state, and contracts
  data/         # backend and platform
```

`ui` uses `model` and `model` uses `data`. The UI framework appears only in `ui/`: the rules and use cases don't know what draws the screen, and that's why they can be tested without it. The [layers](./capas) page explains what each one does, with an end-to-end case.

## How two features collaborate

The chat only allows writing while the order is open, and that piece of data belongs to `reparto` (delivery). Instead of importing `reparto`, the chat declares what it needs in its own words:

```ts
// features/chat-consumidor/model/dependencias.ts
export interface DependenciasChat {
  pedidoAbierto(pedidoId: string): Promise<boolean>;
}
```

The composition, which knows both, fulfills that contract with what `reparto` makes public:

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

If `reparto` changes internally tomorrow, the chat doesn't notice. If it's deleted, the only things to fix are the composition and the route that displayed it.

## When it's worth it

It's worth it when the application has several topics that change for different reasons, or when more than one person or more than one agent works on it at the same time.

It has a cost: each collaboration between features adds a contract and a line in the composition. In an application with one or two screens that isn't going to grow, that work doesn't pay off.

The [layers](./capas) are explained one by one on their page, the [rules](./reglas) give the reason for each decision, and the [examples](./ejemplos) show the complete code for these pieces.
