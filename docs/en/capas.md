---
fuente: 8de0a1ca58c90c727a89df00354771c63648e915
---

# The layers

Each part has a responsibility and things it does not do. The examples follow a single action, adding a product to the cart, from the inside out.

## Clean Architecture inside each feature

Each feature has four folders, and dependencies point toward the domain. That way each one is tested on its own.

```mermaid
flowchart LR
  ui --> aplicacion --> dominio
  infraestructura --> aplicacion
  infraestructura --> dominio
  infraestructura --> platform
```

| Folder | Responsibility | Tested |
|---|---|---|
| `dominio/` | Decide what is allowed | Without faking anything |
| `aplicacion/` | Order the steps of each action | With a fake infrastructure |
| `infraestructura/` | Talk to the server or the device | Against a simulated server |
| `ui/` | Show and listen to the person | With fake use cases |

The use case does not import the infrastructure: it declares an interface, the **port**, and receives it as a parameter.

## The path of an action

```mermaid
sequenceDiagram
  participant U as ui
  participant A as aplicacion
  participant D as dominio
  participant I as infraestructura
  participant C as composicion
  U->>A: agregarProducto(id)
  A->>C: stockDe(id), through a port
  C-->>A: 3 units
  A->>D: agregar(items, id, 3)
  D-->>A: new items
  A->>I: guardar(items), through a port
  I-->>A: saved
  A-->>U: the cart changed
```

## Inside a feature

### `dominio/`: the decisions

Types and pure functions: they receive data and return a result or explain why it can't be done. They import nothing from outside.

```ts
// features/carrito/dominio/agregar.ts
export type Item = { productoId: string; cantidad: number };

export function agregar(items: Item[], productoId: string, stock: number): Item[] {
  const actual = items.find((i) => i.productoId === productoId);
  const cantidad = (actual?.cantidad ?? 0) + 1;
  if (cantidad > stock) throw new Error('No more units left');
  return [...items.filter((i) => i !== actual), { productoId, cantidad }];
}
```

The same layer in a medical appointment application:

```ts
// features/reservas/dominio/cancelar.ts
export function puedeCancelar(horasHastaElTurno: number): void {
  if (horasHastaElTurno < 24) throw new Error('Cancel at least one day in advance');
}
```

Not here: calling the server, showing a message, or knowing which screen is open.

### `aplicacion/`: the steps of each action

First the ports: what the feature needs and cannot solve alone, in its own words.

```ts
// features/carrito/aplicacion/puertos.ts
import type { Item } from '../dominio/agregar';

/** Fulfilled by infraestructura/, of this same feature. */
export interface RepositorioCarrito {
  guardar(items: Item[]): Promise<void>;
}

/** Fulfilled by the composition. */
export interface DependenciasCarrito {
  stockDe(productoId: string): Promise<number>;
}
```

Then the use case: it asks for what is missing, lets the domain decide, and saves. It decides nothing on its own.

```ts
// features/carrito/aplicacion/casos-de-uso/agregarProducto.ts
import type { Store } from '@/shared/estado';
import { agregar, type Item } from '../../dominio/agregar.ts';
import type { DependenciasCarrito, RepositorioCarrito } from '../puertos';

export function crearAgregarProducto(repositorio: RepositorioCarrito, items: Store<Item[]>) {
  return async (productoId: string, deps: DependenciasCarrito) => {
    const stock = await deps.stockDe(productoId);
    const nuevos = agregar(items.leer(), productoId, stock); // read after waiting
    await repositorio.guardar(nuevos);
    items.escribir(nuevos);
  };
}
```

Since it receives the repository, it is tested without a network:

```ts
// features/carrito/aplicacion/casos-de-uso/agregarProducto.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearStore } from '../../../../shared/estado/index.ts';
import { crearAgregarProducto } from './agregarProducto.ts';

test('does not save without stock', async () => {
  let guardados = 0;
  const agregar = crearAgregarProducto({ guardar: async () => { guardados++; } }, crearStore([]));
  await assert.rejects(agregar('p1', { stockDe: async () => 0 }), /No more/);
  assert.equal(guardados, 0);
});
```

This is the short version: what to do if saving fails or there are two taps in a row is in the [rules](./reglas).

Not here: the `fetch`, the names the backend uses, or anything about the screen.

### `infraestructura/`: the conversation with the outside

It fulfills the ports of its feature. It talks to the server or the device and translates names, formats, and errors.

```ts
// features/carrito/infraestructura/api/repositorioCarrito.ts
import { pedir } from '@/platform/red';
import type { RepositorioCarrito } from '../../aplicacion/puertos';

export const repositorioCarrito: RepositorioCarrito = {
  async guardar(items) {
    const cuerpo = items.map((i) => ({ product_id: i.productoId, qty: i.cantidad }));
    await pedir('POST', '/cart', cuerpo).catch(() => {
      throw new Error('Could not save the cart');
    });
  },
};
```

Not here: deciding what is allowed.

It is not the same as `platform/`: `infraestructura/` belongs to a single feature and knows what is saved; `platform/` is used by all and only knows how it is sent.

### `ui/`: what is seen and touched

It shows what happens and reports what the person did. It is the only layer that knows the UI framework; here the browser is used without any.

```ts
// features/carrito/ui/componentes/BotonAgregar.ts
export function BotonAgregar(raiz: HTMLElement, alAgregar: () => Promise<void>) {
  const boton = document.createElement('button');
  const aviso = document.createElement('p');
  aviso.role = 'alert';
  boton.textContent = 'Add to cart';
  boton.onclick = () => {
    boton.disabled = true; // avoids saving twice
    aviso.textContent = '';
    alAgregar()
      .catch((e: Error) => { aviso.textContent = e.message; })
      .finally(() => { boton.disabled = false; });
  };
  raiz.append(boton, aviso);
}
```

Not here: the stock rule, the server request, or navigation.

### `index.ts`: the public API

The door of the feature and the only place that joins its layers. What is not listed here is private: nobody outside sees the repository or the state.

```ts
// features/carrito/index.ts
import { crearStore } from '@/shared/estado';
import { crearAgregarProducto } from './aplicacion/casos-de-uso/agregarProducto';
import type { DependenciasCarrito } from './aplicacion/puertos';
import type { Item } from './dominio/agregar';
import { repositorioCarrito } from './infraestructura/api/repositorioCarrito';
import { BotonAgregar } from './ui/componentes/BotonAgregar';

const items = crearStore<Item[]>([]);
const agregarProducto = crearAgregarProducto(repositorioCarrito, items);

export const mostrarBotonAgregar = (raiz: HTMLElement, productoId: string, deps: DependenciasCarrito) =>
  BotonAgregar(raiz, () => agregarProducto(productoId, deps));
export const vaciarCarrito = () => items.escribir([]);
export type { DependenciasCarrito } from './aplicacion/puertos';
```

## Around the features

### `composicion/`: who talks to whom

The only place that knows all the features. It fulfills each port with what another feature makes public or with `platform/`.

```ts
// composicion/dependencias/index.ts
import type { DependenciasCarrito } from '@/features/carrito';
import { consultarStock } from '@/features/catalogo';

export const dependenciasCarrito: DependenciasCarrito = { stockDe: consultarStock };
```

```ts
// composicion/index.ts — what app/ imports
export { dependenciasCarrito } from './dependencias';
```

When a change in one feature has to cause something in another without a screen in between, you write a **flow**:

```ts
// composicion/flujos/vaciarAlPagar.ts
import { vaciarCarrito } from '@/features/carrito';
import { observarPagoAprobado } from '@/features/pagos';

export const vaciarAlPagar = () => observarPagoAprobado(vaciarCarrito);
```

Not here: business rules. If an `if` about stock or price shows up, it belongs to a feature.

### `app/`: the entry point

It starts the application, starts the flows, and defines what is shown at each address.

```ts
// app/rutas/producto.ts
import { dependenciasCarrito } from '@/composicion';
import { mostrarBotonAgregar } from '@/features/carrito';

export const rutaProducto = (raiz: HTMLElement, id: string) => mostrarBotonAgregar(raiz, id, dependenciasCarrito);
```

### `platform/`: the technical side

It wraps the network, storage, camera, or navigation. It knows how something is done, never what for.

```ts
// platform/almacenamiento/index.ts
export const guardarTexto = (clave: string, valor: string) => localStorage.setItem(clave, valor);
export const leerTexto = (clave: string) => localStorage.getItem(clave);
```

### `shared/`: the generic

Visual components and utilities with the same meaning across the application. A `Boton` goes here; a `BotonAgregarAlCarrito` belongs to its feature.

## The same layers in other applications

| Part | Medical appointments | Team tasks |
|---|---|---|
| Feature | `reservas` | `tareas` |
| Rule | No cancelling with less than a day's notice | A task with open subtasks cannot be closed |
| Use case | Book an appointment | Assign a task |
| Port | `horarioLibre(medicoId, hora)`, fulfilled by `agenda` | `esMiembro(usuarioId)`, fulfilled by `equipo` |
| State | The patient's appointments | The tasks on the board |
| `infraestructura/` | Translates the appointment the server returns | Keeps a copy for offline use |
| `platform/` | Notifications | Storage |
| Flow | On booking, schedule the reminder | On assigning, notify the person |

## Where do I put this

| If it is | It goes in |
|---|---|
| A business decision | `features/<x>/dominio/` |
| The order of the steps of an action | `features/<x>/aplicacion/casos-de-uso/` |
| Something I need from outside | `features/<x>/aplicacion/puertos.ts` |
| Data shared between screens | `features/<x>/aplicacion/` |
| Talking to the server | `features/<x>/infraestructura/` |
| A screen or a component of its own | `features/<x>/ui/` |
| Connecting two features | `composicion/` |
| Using a device capability | `platform/` |
| Something visual with no business vocabulary, used by two features | `shared/ui/` |

The exact limits are in the [rules](./reglas) and a complete case is in the [examples](./ejemplos).
