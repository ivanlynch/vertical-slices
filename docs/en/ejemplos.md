---
fuente: f933edfbfdda10fe437dd1e9acfdbb1232073ba7
---

# Templates

Examples taken from a delivery app. The courier sees the day's orders and taps “Start route”, which only works with location turned on. From that moment on, the app records where they are and lets them write to the recipient of the order in progress. There are three features: `reparto`, `seguimiento`, and `chat-consumidor`. Replace the names with those from your project's domain. They're in the order in which it's best to write a feature: rules, contract, data, use case, screen, public API, and composition. The names are in Spanish because they're the ones the check uses, and they can be translated if you also change them in the script.

## Pure rule and its test

The test in this example and the configuration that follows it are for a project without a test runner.

```ts
// features/reparto/model/reglas.ts — no framework, no network, no platform
export interface Pedido { id: string; direccion: string }
export interface Ruta { id: string; activa: boolean; pedidos: Pedido[]; pedidoEnCursoId: string | null }

/** Returns what changes in the route when it starts, or throws the reason why it can't. */
export function iniciarRuta(ruta: Ruta, ubicacionActiva: boolean): Pick<Ruta, 'activa' | 'pedidoEnCursoId'> {
  const [primero] = ruta.pedidos;
  if (ruta.activa) throw new Error('The route has already started');
  if (!primero) throw new Error('The route has no orders');
  if (!ubicacionActiva) throw new Error('Turn on location to start the route');
  return { activa: true, pedidoEnCursoId: primero.id };
}
```

```ts
// features/reparto/model/reglas.test.ts — run with: node --test "src/**/*.test.ts"
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { iniciarRuta } from './reglas.ts';

const ruta = { id: 'r1', activa: false, pedidos: [{ id: 'p1', direccion: 'Mitre 120' }], pedidoEnCursoId: null };

test('on start, the first order becomes the one in progress', () => {
  assert.deepEqual(iniciarRuta(ruta, true), { activa: true, pedidoEnCursoId: 'p1' });
});

test('does not start the route without location', () => {
  assert.throws(() => iniciarRuta(ruta, false), /location/);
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
import { ErrorDeRed, pedir } from '@/platform/red';
import type { Ruta } from '../model/reglas';

// What the backend sends, with its names. It never leaves this file.
interface RutaDTO {
  route_id: string;
  status: 'PENDING' | 'STARTED';
  stops: { order_id: string; address: string }[];
  current_order_id: string | null;
}

export async function obtenerRutaAsignada(): Promise<Ruta> {
  const dto = await pedir<RutaDTO>('GET', '/routes/today').catch(() => {
    throw new Error('Could not load the route. Check your connection.');
  });
  return {
    id: dto.route_id,
    activa: dto.status === 'STARTED',
    pedidos: dto.stops.map((parada) => ({ id: parada.order_id, direccion: parada.address })),
    pedidoEnCursoId: dto.current_order_id,
  };
}

export async function guardarInicio(rutaId: string): Promise<void> {
  await pedir('POST', `/routes/${rutaId}/start`).catch((e) => {
    const repetida = e instanceof ErrorDeRed && e.estado === 409; // the backend rejects starting twice
    throw new Error(repetida ? 'The route has already started' : 'Could not start the route. Try again.');
  });
}
```

If there's no backend yet, these same functions return in-memory data, with a `shortcut:` comment saying what to replace. The rest of the feature doesn't change when the real one arrives.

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
let guardadas = 0; // actions the backend accepted
let enCamino: Promise<void> | null = null; // only one load at a time
let otraVez = false; // someone asked to load while it was being waited for

export function vaciarReparto() {
  sesion++;
  enCamino = null; // the new session doesn't wait for this load
  store.escribir(null);
}

export function cargarRuta(): Promise<void> {
  otraVez = true;
  return (enCamino ??= pedirRuta());
}

async function pedirRuta() {
  const pedidaEn = sesion;
  while (otraVez) {
    otraVez = false;
    const vistas = guardadas;
    try {
      const ruta = await obtenerRutaAsignada(); // the previous one is still visible while waiting
      if (pedidaEn !== sesion) return;
      if (guardadas === vistas) store.escribir(ruta);
      else otraVez = true; // the response is stale
    } catch (e) {
      if (pedidaEn !== sesion) return; // the error from another session is discarded
      if (otraVez) continue;
      enCamino = null;
      throw e;
    }
  }
  enCamino = null;
}

export async function iniciarRuta(deps: Pick<DependenciasReparto, 'ubicacionDisponible'>) {
  const ubicacionActiva = await deps.ubicacionDisponible();
  const ruta = store.leer(); // read after the await: the route may have changed while permission was being requested
  if (!ruta) throw new Error('The route has not loaded yet');
  const cambio = reglas.iniciarRuta(ruta, ubicacionActiva); // validates before saving
  const guardadaEn = sesion;
  try {
    await guardarInicio(ruta.id);
  } catch (e) {
    if (guardadaEn !== sesion) return;
    await cargarRuta().catch(() => {}); // the backend may have saved it anyway
    if (guardadaEn !== sesion || store.leer()?.activa) return;
    throw e;
  }
  if (guardadaEn !== sesion) return;
  guardadas++; // counts even if the route isn't loaded
  const actual = store.leer();
  if (actual) store.escribir({ ...actual, ...cambio });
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

```ts
// features/reparto/ui/ListaPedidos.ts — draws with the browser's functions, no framework
import type { DependenciasReparto } from '../model/dependencias';
import type { Ruta } from '../model/reglas';
import { cargarRuta, iniciarRuta, observarRuta } from '../model/reparto';

type Deps = Pick<DependenciasReparto, 'abrirPedido' | 'ubicacionDisponible'>;

/** Draws the screen in `raiz` and returns the function that closes it. */
export function ListaPedidos(raiz: HTMLElement, deps: Deps): () => void {
  const lista = document.createElement('ul');
  const iniciar = document.createElement('button');
  const aviso = document.createElement('p');
  aviso.setAttribute('role', 'status');
  raiz.replaceChildren(lista, iniciar, aviso);

  let ruta: Ruta | null = null;
  let guardando = false;
  let errorAlCargar = '';
  let errorAlIniciar = '';

  // Everything is computed together: a store update doesn't overwrite what the screen knows.
  function dibujar() {
    aviso.textContent = errorAlIniciar || errorAlCargar || (ruta ? '' : 'Loading the route…');
    iniciar.textContent = ruta?.activa ? 'Route started' : 'Start route';
    iniciar.disabled = guardando || !ruta || ruta.activa;
    lista.replaceChildren(...(ruta?.pedidos ?? []).map((pedido) => {
      const item = document.createElement('li');
      const abrir = document.createElement('button');
      abrir.textContent = pedido.direccion;
      abrir.onclick = () => deps.abrirPedido(pedido.id); // doesn't know which route it leads to
      item.append(abrir);
      return item;
    }));
  }

  const dejarDeObservar = observarRuta((nueva) => {
    ruta = nueva;
    errorAlCargar = '';
    dibujar();
  });

  iniciar.onclick = () => {
    guardando = true; // prevents a second tap from saving it twice
    errorAlIniciar = '';
    dibujar();
    iniciarRuta(deps)
      .catch((e: Error) => { errorAlIniciar = e.message; })
      .finally(() => {
        guardando = false;
        dibujar();
      });
  };
  cargarRuta().catch((e: Error) => {
    errorAlCargar = e.message;
    dibujar();
  });

  return () => {
    dejarDeObservar();
    raiz.replaceChildren();
  };
}
```

With a framework, only the way it draws changes. Everything else is the same: it receives through `deps` the part of the contract it uses; when shown, it observes the route and loads it; when closed, it stops observing and, if an action was still waiting, the action finishes anyway, but the screen no longer navigates; and if something fails, it shows the error message. It has no rules, doesn't import `data/`, doesn't write to the store, and knows no routes. A store update doesn't re-enable an action in progress or clear its error. If a screen stays alive when another one covers it or when switching tabs, returning to it counts as being shown, so it loads the data again, and while it's covered it doesn't navigate, just as if it were closed. It finds this out from the visibility notification of whatever the project uses to navigate; if that notification comes from the package that navigates, the route passes it to the screen.

## Public API

```ts
// features/reparto/index.ts
export { ListaPedidos } from './ui/ListaPedidos';
export { DetallePedido } from './ui/DetallePedido';
export { cargarRuta, observarContextoRuta, pedidoAbierto, vaciarReparto } from './model/reparto';
export type { ContextoRuta } from './model/reparto';
export type { DependenciasReparto } from './model/dependencias';
```

## The feature that consumes a contract

```ts
// features/chat-consumidor/model/dependencias.ts — what the chat needs, said in its own words
export interface DependenciasChat {
  pedidoAbierto(pedidoId: string): Promise<boolean>;
}
```

```ts
// features/chat-consumidor/model/reglas.ts
export function prepararMensaje(texto: string, pedidoAbierto: boolean): string {
  if (!pedidoAbierto) throw new Error('The order is no longer in progress');
  if (!texto.trim()) throw new Error('Write a message');
  return texto.trim();
}
```

```ts
// features/chat-consumidor/model/mensajes.ts — doesn't know which feature answers for the order
import { guardarMensaje } from '../data/mensajes';
import type { DependenciasChat } from './dependencias';
import { prepararMensaje } from './reglas';

// the screen generates mensajeId and keeps it when retrying
export async function enviarMensaje(deps: DependenciasChat, pedidoId: string, mensajeId: string, texto: string) {
  const mensaje = prepararMensaje(texto, await deps.pedidoAbierto(pedidoId));
  await guardarMensaje(pedidoId, mensajeId, mensaje);
}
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
// cerrarSesion, also from sesion, reports null before waiting for anything: if it first deleted what is stored or talked to the server, the rejected load's error would have time to be shown
import { cargarRuta, vaciarReparto } from '@/features/reparto';
import { cerrarSesion, observarToken } from '@/features/sesion';
import { alRechazarToken, usarToken } from '@/platform/red';

export function conectarSesion(alFallar: (e: Error) => void): () => void {
  alRechazarToken(() => void Promise.resolve(cerrarSesion()).catch(alFallar));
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

`app/` calls `conectarSesion(mostrarError)` only once at startup, where `mostrarError` is the function that shows the error to the user, and waits for the read of the saved session to finish before showing a screen that loads user data; meanwhile it shows the loading state. To choose the screen, it starts observing the session with `observarToken` after calling `conectarSesion` and after that read finishes: that way `platform/red` already has the token when the screen requests its data.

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

```ts
// app/pedido.ts — the route for an order: puts the screen together with what it needs
import { dependenciasReparto } from '@/composicion';
import { DetallePedido } from '@/features/reparto';

export const abrirRutaPedido = (raiz: HTMLElement, datos: { id: string }) =>
  DetallePedido(raiz, { pedidoId: datos.id, deps: dependenciasReparto });
```

Navigation gives it the order id. It has no rules, state, or data access.

## Platform capabilities

```ts
// platform/ubicacion/index.ts — returns positions, doesn't know what an order is
import * as gps from 'marco-ubicacion'; // whichever package the project uses

export async function ubicacionDisponible(): Promise<boolean> {
  if (!(await gps.servicioActivo())) return false;
  return (await gps.pedirPermiso()).concedido;
}
```

```ts
// platform/red/index.ts — makes requests, doesn't know what's being requested or what to tell the user if it fails
const SERVIDOR = 'https://api.ejemplo.com';
let token: string | null = null;

export const usarToken = (nuevo: string | null) => { token = nuevo; };

let avisarRechazo = () => {};
export const alRechazarToken = (avisar: () => void) => { avisarRechazo = avisar; };

export class ErrorDeRed extends Error {
  estado: number;
  constructor(estado: number) {
    super(`The server responded ${estado}`);
    this.estado = estado;
  }
}

export async function pedir<T>(metodo: 'GET' | 'POST', ruta: string, cuerpo?: unknown): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const enviado = token;
  if (enviado) headers.Authorization = `Bearer ${enviado}`;
  const respuesta = await fetch(SERVIDOR + ruta, { method: metodo, headers, body: JSON.stringify(cuerpo) });
  if (respuesta.status === 401 && enviado && enviado === token) avisarRechazo();
  if (!respuesta.ok) throw new ErrorDeRed(respuesta.status);
  return respuesta.status === 204 ? (undefined as T) : respuesta.json();
}
```

```ts
// platform/navegacion/index.ts — the only file that imports the navigation package
import { navegador } from 'marco-navegacion'; // whichever package the project uses

export const navegar = (destino: string, datos: Record<string, string>) => navegador.ir(destino, datos);
```
