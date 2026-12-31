---
fuente: a01f7176ea5bdb15fa672693dd978cc8d4e22328
---

# Templates

Examples of an application for a medical office. Whoever attends sees the day's appointments and taps “Start day”, which only works with notifications on. From then on the application warns when a patient arrives and lets them write the note of the appointment in progress. There are three features: `jornada`, `sala-de-espera`, and `notas`. Replace the names with those of your project's domain. They are in the order in which it is best to write a feature: domain, ports, use case, infrastructure, screen, public API, and composition. The names are in Spanish because they are the ones the check uses; you can translate them if you also change them in the script.

```text
features/jornada/
  index.ts
  dominio/jornada.ts
  aplicacion/puertos.ts
  aplicacion/casos-de-uso/jornada.ts
  infraestructura/api/repositorioJornada.ts
  ui/pantallas/ListaTurnos.ts
```

## Domain and its test

The test in this example and the configuration after it are for a project without a test runner.

```ts
// features/jornada/dominio/jornada.ts — no framework, no network, no platform
export interface Turno { id: string; paciente: string; telefono: string }
export interface Jornada { id: string; iniciada: boolean; turnos: Turno[]; turnoEnCursoId: string | null }

/** Returns what changes in the day when starting it, or throws why it cannot. */
export function iniciarJornada(jornada: Jornada, avisosActivos: boolean): Pick<Jornada, 'iniciada' | 'turnoEnCursoId'> {
  const [primero] = jornada.turnos;
  if (jornada.iniciada) throw new Error('The day has already started');
  if (!primero) throw new Error('No appointments today');
  if (!avisosActivos) throw new Error('Turn on notifications to start the day');
  return { iniciada: true, turnoEnCursoId: primero.id };
}
```

```ts
// features/jornada/dominio/jornada.test.ts — run with: node --test "src/**/*.test.ts"
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { iniciarJornada } from './jornada.ts';

const jornada = { id: 'j1', iniciada: false, turnos: [{ id: 't1', paciente: 'Ana', telefono: '555' }], turnoEnCursoId: null };

test('on start, the first appointment is in progress', () => {
  assert.deepEqual(iniciarJornada(jornada, true), { iniciada: true, turnoEnCursoId: 't1' });
});

test('does not start the day without notifications', () => {
  assert.throws(() => iniciarJornada(jornada, false), /notifications/);
});
```

To import with the `.ts` extension, `tsconfig.json` needs an option that depends on whether `tsc` emits files: if it does not (`noEmit`), `"allowImportingTsExtensions": true`; if it does, `"rewriteRelativeImportExtensions": true`, which requires TypeScript 5.7 or later and writes the extension as `.js` in the output. It also needs `"types": ["node"]`, with `@types/node` installed as a devDependency. Value imports between the `dominio/` and `aplicacion/` files that a test loads carry the extension, because Node does not complete it; an `import type` does not need it.

## Ports

```ts
// features/jornada/aplicacion/puertos.ts — what the use cases need, in their own words
import type { Jornada } from '../dominio/jornada';

/** Fulfilled by infraestructura/, of this same feature. */
export interface RepositorioJornada {
  obtener(): Promise<Jornada>;
  guardarInicio(jornadaId: string): Promise<void>;
}

/** Fulfilled by the composition, with other features or platform/. */
export interface DependenciasJornada {
  abrirNota(turnoId: string): void;
  llamar(telefono: string): Promise<void>;
  avisosActivos(): Promise<boolean>;
}
```

## Use cases

They receive the repository and the store instead of importing them, so a test passes others.

```ts
// features/jornada/aplicacion/casos-de-uso/jornada.ts
import type { Store } from '@/shared/estado';
import { iniciarJornada, type Jornada } from '../../dominio/jornada.ts';
import type { DependenciasJornada, RepositorioJornada } from '../puertos';

export type ContextoJornada = { jornadaId: string; iniciada: boolean; turnoEnCursoId: string | null } | null;

export function crearCasosJornada(repositorio: RepositorioJornada, store: Store<Jornada | null>) {
  let sesion = 0;
  let guardadas = 0; // actions the backend accepted
  let enCamino: Promise<void> | null = null; // one load at a time
  let otraVez = false; // someone asked to load while waiting

  function vaciar() {
    sesion++;
    enCamino = null; // the new session does not wait for this load
    store.escribir(null);
  }

  function cargar(): Promise<void> {
    otraVez = true;
    return (enCamino ??= pedir());
  }

  async function pedir() {
    const pedidaEn = sesion;
    while (otraVez) {
      otraVez = false;
      const vistas = guardadas;
      try {
        const jornada = await repositorio.obtener(); // while waiting, the previous one stays visible
        if (pedidaEn !== sesion) return;
        if (guardadas === vistas) store.escribir(jornada);
        else otraVez = true; // the response is stale
      } catch (e) {
        if (pedidaEn !== sesion) return; // another session’s error is discarded
        if (otraVez) continue;
        enCamino = null;
        throw e;
      }
    }
    enCamino = null;
  }

  async function iniciar(deps: Pick<DependenciasJornada, 'avisosActivos'>) {
    const avisos = await deps.avisosActivos();
    const jornada = store.leer(); // read after the await: it may have changed while asking for permission
    if (!jornada) throw new Error('The day has not loaded yet');
    const cambio = iniciarJornada(jornada, avisos); // validates before saving
    const guardadaEn = sesion;
    try {
      await repositorio.guardarInicio(jornada.id);
    } catch (e) {
      if (guardadaEn !== sesion) return;
      await cargar().catch(() => {}); // the backend may have saved it anyway
      if (guardadaEn !== sesion || store.leer()?.iniciada) return;
      throw e;
    }
    if (guardadaEn !== sesion) return;
    guardadas++; // counts even if the day is not loaded
    const actual = store.leer();
    if (actual) store.escribir({ ...actual, ...cambio });
  }

  function observar(alCambiar: (jornada: Jornada | null) => void): () => void {
    alCambiar(store.leer());
    return store.suscribir(() => alCambiar(store.leer()));
  }

  return {
    vaciar,
    cargar,
    iniciar,
    observar,
    /** One-off query the composition uses to fulfill another feature’s contract. */
    turnoEnCurso: (turnoId: string) => store.leer()?.turnoEnCursoId === turnoId,
    /** Read-only state other modules observe through the composition. */
    observarContexto: (alCambiar: (contexto: ContextoJornada) => void) =>
      observar((j) => alCambiar(j && { jornadaId: j.id, iniciada: j.iniciada, turnoEnCursoId: j.turnoEnCursoId })),
  };
}

export type CasosJornada = ReturnType<typeof crearCasosJornada>;
```

```ts
// features/jornada/aplicacion/casos-de-uso/jornada.test.ts — no network: the repository is fake
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearStore } from '../../../../shared/estado/index.ts';
import { crearCasosJornada } from './jornada.ts';

const jornada = { id: 'j1', iniciada: false, turnos: [{ id: 't1', paciente: 'Ana', telefono: '555' }], turnoEnCursoId: null };
const avisosActivos = async () => true;

test('if saving fails, shows the error and the day stays not started', async () => {
  const casos = crearCasosJornada(
    { obtener: async () => jornada, guardarInicio: async () => { throw new Error('No connection'); } },
    crearStore(null),
  );
  await casos.cargar();
  await assert.rejects(casos.iniciar({ avisosActivos }), /No connection/);
  assert.equal(casos.turnoEnCurso('t1'), false);
});
```

## Infrastructure

```ts
// features/jornada/infraestructura/api/repositorioJornada.ts — fulfills the port
import { ErrorDeRed, pedir } from '@/platform/red';
import type { RepositorioJornada } from '../../aplicacion/puertos';

// What the backend sends, with its names. It does not leave this file.
interface JornadaDTO {
  day_id: string;
  status: 'PENDING' | 'STARTED';
  appointments: { id: string; patient_name: string; phone: string }[];
  current_id: string | null;
}

export const repositorioJornada: RepositorioJornada = {
  async obtener() {
    const dto = await pedir<JornadaDTO>('GET', '/days/today').catch(() => {
      throw new Error('Could not load the day. Check your connection.');
    });
    return {
      id: dto.day_id,
      iniciada: dto.status === 'STARTED',
      turnos: dto.appointments.map((t) => ({ id: t.id, paciente: t.patient_name, telefono: t.phone })),
      turnoEnCursoId: dto.current_id,
    };
  },
  async guardarInicio(jornadaId) {
    await pedir('POST', `/days/${jornadaId}/start`).catch((e) => {
      const repetida = e instanceof ErrorDeRed && e.estado === 409; // the backend rejects starting twice
      throw new Error(repetida ? 'The day has already started' : 'Could not start the day. Try again.');
    });
  },
};
```

If there is no backend yet, the repository returns in-memory data, with a `shortcut:` comment saying what to replace. The rest of the feature does not change when the real one arrives.

## Screen

```ts
// features/jornada/ui/pantallas/ListaTurnos.ts — draws with browser functions, no framework
import type { CasosJornada } from '../../aplicacion/casos-de-uso/jornada';
import type { DependenciasJornada } from '../../aplicacion/puertos';
import type { Jornada } from '../../dominio/jornada';

type Casos = Pick<CasosJornada, 'observar' | 'cargar' | 'iniciar'>;

/** Draws the screen in `raiz` and returns the function that closes it. */
export function ListaTurnos(raiz: HTMLElement, casos: Casos, deps: DependenciasJornada): () => void {
  const lista = document.createElement('ul');
  const iniciar = document.createElement('button');
  const aviso = document.createElement('p');
  aviso.setAttribute('role', 'status');
  raiz.replaceChildren(lista, iniciar, aviso);

  let jornada: Jornada | null = null;
  let guardando = false;
  let errorAlCargar = '';
  let errorAlIniciar = '';

  // Everything is computed together: a store notification does not overwrite what the screen knows.
  function dibujar() {
    aviso.textContent = errorAlIniciar || errorAlCargar || (jornada ? '' : 'Loading the day…');
    iniciar.textContent = jornada?.iniciada ? 'Day started' : 'Start day';
    iniciar.disabled = guardando || !jornada || jornada.iniciada;
    lista.replaceChildren(...(jornada?.turnos ?? []).map((turno) => {
      const item = document.createElement('li');
      const abrir = document.createElement('button');
      abrir.textContent = turno.paciente;
      abrir.onclick = () => deps.abrirNota(turno.id); // does not know which route it leads to
      item.append(abrir);
      return item;
    }));
  }

  const dejarDeObservar = casos.observar((nueva) => {
    jornada = nueva;
    errorAlCargar = '';
    dibujar();
  });

  iniciar.onclick = () => {
    guardando = true; // keeps a second tap from saving twice
    errorAlIniciar = '';
    dibujar();
    casos.iniciar(deps)
      .catch((e: Error) => { errorAlIniciar = e.message; })
      .finally(() => {
        guardando = false;
        dibujar();
      });
  };
  casos.cargar().catch((e: Error) => {
    errorAlCargar = e.message;
    dibujar();
  });

  return () => {
    dejarDeObservar();
    raiz.replaceChildren();
  };
}
```

With a framework only the drawing changes. The rest is the same: it receives the use cases and the part of the contract it uses; when shown it observes the day and loads it; when closed it stops observing and, if an action was still waiting, the action finishes anyway, but the screen no longer navigates; and if something fails, it shows the error message. It has no rules, does not import `infraestructura/`, does not write the store, and knows no routes. A store notification does not re-enable an action in progress or erase its error. If a screen stays alive when another covers it or when switching tabs, going back to it counts as being shown, so it loads the data again, and while covered it does not navigate, as if it were closed. It learns this from the visibility notice of whatever the project uses to navigate; if that notice comes from the navigation package, the route passes it in.

## Public API

`index.ts` is the only one that joins the use cases with the infrastructure. Neither the repository nor the store leaves the feature.

```ts
// features/jornada/index.ts
import { crearStore } from '@/shared/estado';
import { crearCasosJornada } from './aplicacion/casos-de-uso/jornada';
import type { DependenciasJornada } from './aplicacion/puertos';
import type { Jornada } from './dominio/jornada';
import { repositorioJornada } from './infraestructura/api/repositorioJornada';
import { ListaTurnos } from './ui/pantallas/ListaTurnos';

const casos = crearCasosJornada(repositorioJornada, crearStore<Jornada | null>(null));

export const abrirListaTurnos = (raiz: HTMLElement, deps: DependenciasJornada) => ListaTurnos(raiz, casos, deps);
export const cargarJornada = casos.cargar;
export const vaciarJornada = casos.vaciar;
export const turnoEnCurso = casos.turnoEnCurso;
export const observarContextoJornada = casos.observarContexto;
export type { ContextoJornada } from './aplicacion/casos-de-uso/jornada';
export type { DependenciasJornada } from './aplicacion/puertos';
```

## The feature that consumes a contract

```ts
// features/notas/aplicacion/puertos.ts
export interface DependenciasNotas {
  turnoEnCurso(turnoId: string): Promise<boolean>;
}

export interface RepositorioNotas {
  guardar(turnoId: string, notaId: string, texto: string): Promise<void>;
}
```

```ts
// features/notas/dominio/nota.ts
export function prepararNota(texto: string, turnoEnCurso: boolean): string {
  if (!turnoEnCurso) throw new Error('The appointment is no longer in progress');
  if (!texto.trim()) throw new Error('Write the note');
  return texto.trim();
}
```

```ts
// features/notas/aplicacion/casos-de-uso/guardarNota.ts — does not know which feature answers for the appointment
import { prepararNota } from '../../dominio/nota.ts';
import type { DependenciasNotas, RepositorioNotas } from '../puertos';

// the screen generates notaId and keeps it when retrying
export async function guardarNota(
  repositorio: RepositorioNotas,
  deps: DependenciasNotas,
  turnoId: string,
  notaId: string,
  texto: string,
) {
  const nota = prepararNota(texto, await deps.turnoEnCurso(turnoId));
  await repositorio.guardar(turnoId, notaId, nota);
}
```

## Composition

```ts
// composicion/dependencias/index.ts — the only place that knows features, navigation, and platform
import { cargarJornada, turnoEnCurso, type DependenciasJornada } from '@/features/jornada';
import type { DependenciasNotas } from '@/features/notas';
import { avisosActivos } from '@/platform/avisos';
import { navegar } from '@/platform/navegacion';
import { llamar } from '@/platform/telefono';

export const dependenciasJornada: DependenciasJornada = {
  abrirNota: (turnoId) => navegar('nota', { turnoId }),
  llamar,
  avisosActivos,
};

export const dependenciasNotas: DependenciasNotas = {
  turnoEnCurso: async (turnoId) => {
    await cargarJornada(); // the note can open without any screen having loaded the day
    return turnoEnCurso(turnoId);
  },
};
```

```ts
// composicion/sesion/index.ts — observarToken, from the sesion feature, reports the current token and every change, with null on sign out
// cerrarSesion, also from sesion, reports null before awaiting anything: if it first erased stored data or talked to the server, the rejected load’s error would get shown
import { cargarJornada, vaciarJornada } from '@/features/jornada';
import { cerrarSesion, observarToken } from '@/features/sesion';
import { alRechazarToken, usarToken } from '@/platform/red';

export function conectarSesion(alFallar: (e: Error) => void): () => void {
  alRechazarToken(() => void Promise.resolve(cerrarSesion()).catch(alFallar));
  return observarToken((token) => {
    usarToken(token);
    if (token) cargarJornada().catch(alFallar);
    else vaciarJornada();
  });
}
```

```ts
// composicion/index.ts — what app/ imports
export { dependenciasJornada, dependenciasNotas } from './dependencias';
export { iniciarFlujoAtender } from './flujos/atender';
export { conectarSesion } from './sesion';
```

`app/` calls `conectarSesion(mostrarError)` only once at startup, where `mostrarError` is the function that shows the error to the user, and waits for the stored session to be read before showing a screen that loads user data; meanwhile it shows the loading state. To choose the screen, it starts observing the session with `observarToken` after calling `conectarSesion` and after that read finishes: that way `platform/red` already has the token when the screen asks for its data.

## Flow between features

```ts
// composicion/flujos/atender.ts — jornada does not know the waiting room exists
import { observarContextoJornada } from '@/features/jornada';
import { dejarDeRecibir, recibirPacientes } from '@/features/sala-de-espera';

export function iniciarFlujoAtender(alFallar: (e: Error) => void): () => void {
  let ultimo: Promise<void> = Promise.resolve();
  const enOrden = (paso: () => void | Promise<void>) => {
    ultimo = ultimo.then(paso).catch(alFallar);
  };
  const dejar = observarContextoJornada((c) => {
    if (c?.iniciada) enOrden(() => recibirPacientes({ jornadaId: c.jornadaId, turnoId: c.turnoEnCursoId }));
    else enOrden(dejarDeRecibir);
  });
  return () => {
    dejar();
    enOrden(dejarDeRecibir);
  };
}
```

`app/` calls `iniciarFlujoAtender(mostrarError)` only once at startup. It receives the same function because the flow has no screen. The commands are queued because stopping can arrive while starting is still waiting. Also, the flow receives a notification for every store change, so the commands it calls must be repeatable without effect: `recibirPacientes` when already receiving only updates the context.

## Route

```ts
// app/rutas/turnos.ts — joins the screen with what it needs
import { dependenciasJornada } from '@/composicion';
import { abrirListaTurnos } from '@/features/jornada';

export const rutaTurnos = (raiz: HTMLElement) => abrirListaTurnos(raiz, dependenciasJornada);
```

It has no rules, state, or data access.

## Platform capabilities

```ts
// platform/notifications/index.ts — asks permission to notify, does not know what an appointment is
import * as avisos from 'marco-avisos'; // whatever package the project uses

export async function avisosActivos(): Promise<boolean> {
  return (await avisos.pedirPermiso()).concedido;
}
```

```ts
// platform/red/index.ts — makes requests, does not know what is asked nor what to tell the user if it fails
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
import { navegador } from 'marco-navegacion'; // whatever package the project uses

export const navegar = (destino: string, datos: Record<string, string>) => navegador.ir(destino, datos);
```
