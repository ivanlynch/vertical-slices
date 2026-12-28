---
fuente: a4d020fd97833e76303d653a18a168fc5130e521
---

# Templates

Examples taken from a delivery app with three features (`reparto`, `seguimiento`, `chat-consumidor`). Replace the names with those from your project's domain. They're in the order in which it's best to write a feature: rules, contract, data, use case, screen, public API, and composition. The names are in Spanish because they're the ones the check uses, and they can be translated if you also change them in the script.

## Pure rule and its test

The test in this example and the configuration that follows it are for a project without a test runner.

```ts
// features/reparto/model/reglas.ts — no framework, no network, no platform
export interface Ruta { id: string; activa: boolean; pedidoEnCursoId: string | null }

export function iniciarRuta(ruta: Ruta, ubicacionActiva: boolean): Ruta {
  if (ruta.activa) throw new Error('The route has already started');
  if (!ubicacionActiva) throw new Error('Turn on location to start the route');
  return { ...ruta, activa: true };
}
```

```ts
// features/reparto/model/reglas.test.ts — run with: node --test "src/**/*.test.ts"
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { iniciarRuta } from './reglas.ts';

test('does not start the route without location', () => {
  assert.throws(() => iniciarRuta({ id: 'r1', activa: false, pedidoEnCursoId: null }, false), /location/);
});
```

To import with the `.ts` extension in the test, `tsconfig.json` needs an option that depends on whether `tsc` emits files: if it doesn't (`noEmit`), `"allowImportingTsExtensions": true`; if it does, `"rewriteRelativeImportExtensions": true`, which requires TypeScript 5.7 or later and writes the extension as `.js` in the output. It also needs `"types": ["node"]`, with `@types/node` installed as a devDependency. Value imports between the `model/` files that the test loads also carry the extension, such as `import { enHorario } from './horario.ts'`, because Node doesn't fill it in; an `import type` doesn't need it.

## Contract defined by the feature

```ts
// features/reparto/model/dependencias.ts
export interface DependenciasReparto {
  abrirPedido(pedidoId: string): void;
  abrirChat(pedidoId: string): void;
  abrirMapa(direccion: string): Promise<void>;
  ubicacionDisponible(): Promise<boolean>;
}
```

## Data

```ts
// features/reparto/data/rutas.ts — imports only types from model
import type { Ruta } from '../model/reglas';

// shortcut: in-memory data because no backend is defined; replace with the real client and translate its DTO and errors here.
const iniciadas = new Set<string>();

export async function obtenerRutaAsignada(): Promise<Ruta> {
  return { id: 'r-1', activa: iniciadas.has('r-1'), pedidoEnCursoId: null };
}

export async function guardarInicio(rutaId: string): Promise<void> {
  iniciadas.add(rutaId);
}
```

## Use case with state

```ts
// features/reparto/model/reparto.ts
import { crearStore } from '@/shared/estado';
import { guardarInicio, obtenerRutaAsignada } from '../data/rutas';
import type { DependenciasReparto } from './dependencias';
import * as reglas from './reglas';

const store = crearStore<reglas.Ruta | null>(null);

export function observarRuta(alCambiar: (ruta: reglas.Ruta | null) => void): () => void {
  alCambiar(store.leer());
  return store.suscribir(() => alCambiar(store.leer()));
}

let sesion = 0;
export function vaciarReparto() {
  sesion++;
  store.escribir(null);
}

export async function cargarRuta() {
  const antes = store.leer(); // still visible while waiting
  const pedidaEn = sesion;
  const ruta = await obtenerRutaAsignada();
  if (pedidaEn === sesion && store.leer() === antes) store.escribir(ruta); // if it changed during the wait, the response is stale
}

export async function iniciarRuta(deps: Pick<DependenciasReparto, 'ubicacionDisponible'>) {
  const ubicacionActiva = await deps.ubicacionDisponible();
  const ruta = store.leer(); // read after the await: the route may have changed while permission was being requested
  if (!ruta) throw new Error('The route has not loaded yet');
  reglas.iniciarRuta(ruta, ubicacionActiva); // validates before saving
  const guardadaEn = sesion;
  await guardarInicio(ruta.id);
  const actual = store.leer();
  if (guardadaEn === sesion && actual) store.escribir({ ...actual, activa: true });
}

/** One-off query that the composition uses to fulfill another feature's contract. */
export const pedidoAbierto = (pedidoId: string) => store.leer()?.pedidoEnCursoId === pedidoId;

/** Read-only state that other modules can observe through the composition. */
export type ContextoRuta = { rutaId: string; activa: boolean; pedidoEnCursoId: string | null } | null;

export function observarContextoRuta(alCambiar: (contexto: ContextoRuta) => void): () => void {
  return observarRuta((r) => alCambiar(r && { rutaId: r.id, activa: r.activa, pedidoEnCursoId: r.pedidoEnCursoId }));
}
```

## Screen

`features/reparto/ui/ListaPedidos` receives through `deps` the part of the contract it uses (`ubicacionDisponible`). When shown, it calls `observarRuta`, wired up with its framework's mechanism, and `cargarRuta`; when closed, it stops observing. The button to start the route calls `iniciarRuta(deps)` and, if a load or a rule fails, shows the error message. No rules, no `data/`, no writing to the store, and no routes.

## Public API

```ts
// features/reparto/index.ts
export { ListaPedidos } from './ui/ListaPedidos';
export { DetallePedido } from './ui/DetallePedido';
export { cargarRuta, observarContextoRuta, pedidoAbierto, vaciarReparto } from './model/reparto';
export type { ContextoRuta } from './model/reparto';
export type { DependenciasReparto } from './model/dependencias';
```

## Composition

```ts
// composicion/dependencias.ts — the only place that knows features, navigation, and platform
import type { DependenciasChat } from '@/features/chat-consumidor';
import { cargarRuta, pedidoAbierto, type DependenciasReparto } from '@/features/reparto';
import { abrirDireccion } from '@/platform/mapas';
import { navegar } from '@/platform/navegacion';
import { ubicacionDisponible } from '@/platform/ubicacion';

export const dependenciasReparto: DependenciasReparto = {
  abrirPedido: (id) => navegar('pedido', { id }),
  abrirChat: (pedidoId) => navegar('chat', { pedidoId }),
  abrirMapa: abrirDireccion,
  ubicacionDisponible,
};

export const dependenciasChat: DependenciasChat = {
  pedidoAbierto: async (pedidoId) => {
    await cargarRuta(); // the chat can open without any screen having loaded the route
    return pedidoAbierto(pedidoId);
  },
};
```

```ts
// composicion/sesion.ts — observarToken, from the sesion feature, reports the current token and every change, with null on sign-out
import { cargarRuta, vaciarReparto } from '@/features/reparto';
import { observarToken } from '@/features/sesion';
import { usarToken } from '@/platform/red';

export function conectarSesion(alFallar: (e: Error) => void): () => void {
  return observarToken((token) => {
    usarToken(token);
    if (token) cargarRuta().catch(alFallar);
    else vaciarReparto();
  });
}
```

```ts
// composicion/index.ts — what the routes import
export { iniciarFlujoOperarRuta } from './flujos/operar-ruta';
export { dependenciasChat, dependenciasReparto } from './dependencias';
export { conectarSesion } from './sesion';
```

`app/` calls `conectarSesion(mostrarError)` only once at startup, where `mostrarError` is the function that shows the error to the user, and waits for the read of the saved session to finish before showing a screen that loads user data; meanwhile it shows the loading state.

## Flow between features

```ts
// composicion/flujos/operar-ruta.ts — reparto doesn't know that seguimiento exists
import { observarContextoRuta } from '@/features/reparto';
import { detenerSeguimiento, iniciarSeguimiento } from '@/features/seguimiento';

export function iniciarFlujoOperarRuta(alFallar: (e: Error) => void): () => void {
  let ultimo: Promise<void> = Promise.resolve();
  const enOrden = (paso: () => void | Promise<void>) => {
    ultimo = ultimo.then(paso).catch(alFallar);
  };
  const dejar = observarContextoRuta((c) => {
    if (c?.activa) enOrden(() => iniciarSeguimiento({ rutaId: c.rutaId, pedidoId: c.pedidoEnCursoId }));
    else enOrden(detenerSeguimiento);
  });
  return () => {
    dejar();
    enOrden(detenerSeguimiento);
  };
}
```

`app/` calls `iniciarFlujoOperarRuta(mostrarError)` only once at startup. It receives the same function because the flow has no screen. The commands are queued because a stop can arrive while a start is still waiting. Also, the flow is notified of every store change, so the commands it calls must be repeatable without effect: `iniciarSeguimiento` with tracking already active only updates the context.

## Route

The route for an order, in `app/`, receives the order id from navigation and shows `DetallePedido`, imported from `@/features/reparto`, passing it `pedidoId` and `deps={dependenciasReparto}`, from `@/composicion`. It has no rules, state, or data access.

## Platform capability

```ts
// platform/ubicacion/index.ts — returns positions, doesn't know what an order is
import * as gps from 'marco-ubicacion'; // whichever package the project uses

export async function ubicacionDisponible(): Promise<boolean> {
  if (!(await gps.servicioActivo())) return false;
  return (await gps.pedirPermiso()).concedido;
}
```
