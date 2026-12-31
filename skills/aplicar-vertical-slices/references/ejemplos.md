# Plantillas

Ejemplos de una aplicación para un consultorio. Quien atiende ve los turnos del día y toca «Iniciar jornada», que solo funciona con los avisos activados. Desde ese momento la aplicación avisa cuando llega un paciente y permite escribir la nota del turno en curso. Son tres features: `jornada`, `sala-de-espera` y `notas`. Reemplazá los nombres por los del dominio del proyecto. Están en el orden en que conviene escribir una feature: dominio, puertos, caso de uso, infraestructura, pantalla, API pública y composición.

```text
features/jornada/
  index.ts
  dominio/jornada.ts
  aplicacion/puertos.ts
  aplicacion/casos-de-uso/jornada.ts
  infraestructura/api/repositorioJornada.ts
  ui/pantallas/ListaTurnos.ts
```

## Dominio y su test

El test de este ejemplo y la configuración que le sigue son para el proyecto sin corredor de tests.

```ts
// features/jornada/dominio/jornada.ts — sin framework, sin red, sin plataforma
export interface Turno { id: string; paciente: string; telefono: string }
export interface Jornada { id: string; iniciada: boolean; turnos: Turno[]; turnoEnCursoId: string | null }

/** Devuelve lo que cambia en la jornada al iniciarla, o lanza el motivo por el que no se puede. */
export function iniciarJornada(jornada: Jornada, avisosActivos: boolean): Pick<Jornada, 'iniciada' | 'turnoEnCursoId'> {
  const [primero] = jornada.turnos;
  if (jornada.iniciada) throw new Error('La jornada ya está iniciada');
  if (!primero) throw new Error('No hay turnos para hoy');
  if (!avisosActivos) throw new Error('Activá los avisos para iniciar la jornada');
  return { iniciada: true, turnoEnCursoId: primero.id };
}
```

```ts
// features/jornada/dominio/jornada.test.ts — se corre con: node --test "src/**/*.test.ts"
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { iniciarJornada } from './jornada.ts';

const jornada = { id: 'j1', iniciada: false, turnos: [{ id: 't1', paciente: 'Ana', telefono: '555' }], turnoEnCursoId: null };

test('al iniciar, el primer turno queda en curso', () => {
  assert.deepEqual(iniciarJornada(jornada, true), { iniciada: true, turnoEnCursoId: 't1' });
});

test('no inicia la jornada sin avisos', () => {
  assert.throws(() => iniciarJornada(jornada, false), /avisos/);
});
```

Para importar con extensión `.ts`, el `tsconfig.json` necesita una opción que depende de si `tsc` genera archivos: si no los genera (`noEmit`), `"allowImportingTsExtensions": true`; si los genera, `"rewriteRelativeImportExtensions": true`, que pide TypeScript 5.7 o posterior y escribe la extensión como `.js` en la salida. También necesita `"types": ["node"]`, con `@types/node` instalado como devDependency. Los imports de valores entre los archivos de `dominio/` y `aplicacion/` que carga un test llevan la extensión, porque Node no la completa; un `import type` no la necesita.

## Puertos

```ts
// features/jornada/aplicacion/puertos.ts — lo que los casos de uso necesitan, dicho en sus palabras
import type { Jornada } from '../dominio/jornada';

/** Lo cumple infraestructura/, de esta misma feature. */
export interface RepositorioJornada {
  obtener(): Promise<Jornada>;
  guardarInicio(jornadaId: string): Promise<void>;
}

/** Lo cumple la composición, con otras features o con platform/. */
export interface DependenciasJornada {
  abrirNota(turnoId: string): void;
  llamar(telefono: string): Promise<void>;
  avisosActivos(): Promise<boolean>;
}
```

## Casos de uso

Reciben el repositorio y el store en vez de importarlos, así un test les pasa otros.

```ts
// features/jornada/aplicacion/casos-de-uso/jornada.ts
import type { Store } from '@/shared/estado';
import { iniciarJornada, type Jornada } from '../../dominio/jornada.ts';
import type { DependenciasJornada, RepositorioJornada } from '../puertos';

export type ContextoJornada = { jornadaId: string; iniciada: boolean; turnoEnCursoId: string | null } | null;

export function crearCasosJornada(repositorio: RepositorioJornada, store: Store<Jornada | null>) {
  let sesion = 0;
  let guardadas = 0; // acciones que el backend aceptó
  let enCamino: Promise<void> | null = null; // una sola carga a la vez
  let otraVez = false; // alguien pidió cargar mientras se esperaba

  function vaciar() {
    sesion++;
    enCamino = null; // la sesión nueva no espera esta carga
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
        const jornada = await repositorio.obtener(); // mientras se espera, se sigue viendo la anterior
        if (pedidaEn !== sesion) return;
        if (guardadas === vistas) store.escribir(jornada);
        else otraVez = true; // la respuesta es vieja
      } catch (e) {
        if (pedidaEn !== sesion) return; // el error de otra sesión se descarta
        if (otraVez) continue;
        enCamino = null;
        throw e;
      }
    }
    enCamino = null;
  }

  async function iniciar(deps: Pick<DependenciasJornada, 'avisosActivos'>) {
    const avisos = await deps.avisosActivos();
    const jornada = store.leer(); // se lee después del await: pudo cambiar mientras se pedía el permiso
    if (!jornada) throw new Error('Todavía no se cargó la jornada');
    const cambio = iniciarJornada(jornada, avisos); // valida antes de guardar
    const guardadaEn = sesion;
    try {
      await repositorio.guardarInicio(jornada.id);
    } catch (e) {
      if (guardadaEn !== sesion) return;
      await cargar().catch(() => {}); // el backend pudo guardarlo igual
      if (guardadaEn !== sesion || store.leer()?.iniciada) return;
      throw e;
    }
    if (guardadaEn !== sesion) return;
    guardadas++; // cuenta aunque la jornada no esté cargada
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
    /** Consulta puntual que la composición usa para cumplir el contrato de otra feature. */
    turnoEnCurso: (turnoId: string) => store.leer()?.turnoEnCursoId === turnoId,
    /** Estado de solo lectura que otros módulos observan a través de la composición. */
    observarContexto: (alCambiar: (contexto: ContextoJornada) => void) =>
      observar((j) => alCambiar(j && { jornadaId: j.id, iniciada: j.iniciada, turnoEnCursoId: j.turnoEnCursoId })),
  };
}

export type CasosJornada = ReturnType<typeof crearCasosJornada>;
```

```ts
// features/jornada/aplicacion/casos-de-uso/jornada.test.ts — sin red: el repositorio es falso
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearStore } from '../../../../shared/estado/index.ts';
import { crearCasosJornada } from './jornada.ts';

const jornada = { id: 'j1', iniciada: false, turnos: [{ id: 't1', paciente: 'Ana', telefono: '555' }], turnoEnCursoId: null };
const avisosActivos = async () => true;

test('si guardar falla, muestra el error y la jornada sigue sin iniciar', async () => {
  const casos = crearCasosJornada(
    { obtener: async () => jornada, guardarInicio: async () => { throw new Error('Sin conexión'); } },
    crearStore(null),
  );
  await casos.cargar();
  await assert.rejects(casos.iniciar({ avisosActivos }), /Sin conexión/);
  assert.equal(casos.turnoEnCurso('t1'), false);
});
```

## Infraestructura

```ts
// features/jornada/infraestructura/api/repositorioJornada.ts — cumple el puerto
import { ErrorDeRed, pedir } from '@/platform/red';
import type { RepositorioJornada } from '../../aplicacion/puertos';

// Lo que manda el backend, con sus nombres. No sale de este archivo.
interface JornadaDTO {
  day_id: string;
  status: 'PENDING' | 'STARTED';
  appointments: { id: string; patient_name: string; phone: string }[];
  current_id: string | null;
}

export const repositorioJornada: RepositorioJornada = {
  async obtener() {
    const dto = await pedir<JornadaDTO>('GET', '/days/today').catch(() => {
      throw new Error('No se pudo cargar la jornada. Revisá la conexión.');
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
      const repetida = e instanceof ErrorDeRed && e.estado === 409; // el backend rechaza iniciar dos veces
      throw new Error(repetida ? 'La jornada ya está iniciada' : 'No se pudo iniciar la jornada. Probá de nuevo.');
    });
  },
};
```

Si todavía no hay backend, el repositorio devuelve datos en memoria, con un comentario `shortcut:` que diga qué reemplazar. El resto de la feature no cambia cuando llega el real.

## Pantalla

```ts
// features/jornada/ui/pantallas/ListaTurnos.ts — dibuja con las funciones del navegador, sin framework
import type { CasosJornada } from '../../aplicacion/casos-de-uso/jornada';
import type { DependenciasJornada } from '../../aplicacion/puertos';
import type { Jornada } from '../../dominio/jornada';

type Casos = Pick<CasosJornada, 'observar' | 'cargar' | 'iniciar'>;

/** Dibuja la pantalla en `raiz` y devuelve la función que la cierra. */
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

  // Todo se calcula junto: un aviso del store no pisa lo que la pantalla sabe.
  function dibujar() {
    aviso.textContent = errorAlIniciar || errorAlCargar || (jornada ? '' : 'Cargando la jornada…');
    iniciar.textContent = jornada?.iniciada ? 'Jornada iniciada' : 'Iniciar jornada';
    iniciar.disabled = guardando || !jornada || jornada.iniciada;
    lista.replaceChildren(...(jornada?.turnos ?? []).map((turno) => {
      const item = document.createElement('li');
      const abrir = document.createElement('button');
      abrir.textContent = turno.paciente;
      abrir.onclick = () => deps.abrirNota(turno.id); // no sabe a qué ruta lleva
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
    guardando = true; // evita que un segundo toque lo guarde dos veces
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

Con un framework cambia solo cómo se dibuja. Lo demás es igual: recibe los casos de uso y la parte del contrato que usa; al mostrarse observa la jornada y la carga; al cerrarse deja de observar y, si una acción todavía esperaba, la acción termina igual, pero la pantalla ya no navega; y si algo falla, muestra el mensaje del error. No tiene reglas, no importa `infraestructura/`, no escribe el store y no conoce rutas. Un aviso del store no reactiva una acción en curso ni borra su error. Si una pantalla sigue viva cuando otra la tapa o al cambiar de pestaña, volver a ella cuenta como mostrarse, así que vuelve a cargar el dato, y mientras está tapada no navega, igual que si estuviera cerrada. Se entera por el aviso de visibilidad de lo que el proyecto usa para navegar; si ese aviso sale del paquete que navega, se lo pasa la ruta.

## API pública

El `index.ts` es el único que junta los casos de uso con la infraestructura. Ni el repositorio ni el store salen de la feature.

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

## La feature que consume un contrato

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
  if (!turnoEnCurso) throw new Error('El turno ya no está en curso');
  if (!texto.trim()) throw new Error('Escribí la nota');
  return texto.trim();
}
```

```ts
// features/notas/aplicacion/casos-de-uso/guardarNota.ts — no sabe qué feature responde por el turno
import { prepararNota } from '../../dominio/nota.ts';
import type { DependenciasNotas, RepositorioNotas } from '../puertos';

// notaId lo genera la pantalla y lo conserva al reintentar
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

## Composición

```ts
// composicion/dependencias/index.ts — único lugar que conoce features, navegación y plataforma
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
    await cargarJornada(); // la nota puede abrirse sin que ninguna pantalla haya cargado la jornada
    return turnoEnCurso(turnoId);
  },
};
```

```ts
// composicion/sesion/index.ts — observarToken, de la feature sesion, avisa el token actual y cada cambio, con null al salir
// cerrarSesion, también de sesion, avisa null antes de esperar nada: si primero borrara lo guardado o le hablara al servidor, el error de la carga rechazada alcanzaría a mostrarse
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
// composicion/index.ts — lo que importa app/
export { dependenciasJornada, dependenciasNotas } from './dependencias';
export { iniciarFlujoAtender } from './flujos/atender';
export { conectarSesion } from './sesion';
```

`app/` llama a `conectarSesion(mostrarError)` una sola vez al arrancar, donde `mostrarError` es la función que muestra el error al usuario, y espera a que termine la lectura de la sesión guardada antes de mostrar una pantalla que carga datos del usuario; mientras tanto muestra el estado de carga. Para elegir la pantalla, empieza a observar la sesión con `observarToken` después de llamar a `conectarSesion` y de que termine esa lectura: así `platform/red` ya tiene el token cuando la pantalla pide sus datos.

## Flujo entre features

```ts
// composicion/flujos/atender.ts — jornada no sabe que la sala de espera existe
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

`app/` llama a `iniciarFlujoAtender(mostrarError)` una sola vez al arrancar. Recibe la misma función porque el flujo no tiene pantalla. Los comandos se encolan porque detener puede llegar mientras iniciar todavía espera. Además, el flujo recibe un aviso por cada cambio del store, así que los comandos que llama tienen que poder repetirse sin efecto: `recibirPacientes` cuando ya está recibiendo solo actualiza el contexto.

## Ruta

```ts
// app/rutas/turnos.ts — junta la pantalla con lo que necesita
import { dependenciasJornada } from '@/composicion';
import { abrirListaTurnos } from '@/features/jornada';

export const rutaTurnos = (raiz: HTMLElement) => abrirListaTurnos(raiz, dependenciasJornada);
```

No tiene reglas, estado ni acceso a datos.

## Capacidades de plataforma

```ts
// platform/avisos/index.ts — pide permiso para avisar, no sabe qué es un turno
import * as avisos from 'marco-avisos'; // el paquete que use el proyecto

export async function avisosActivos(): Promise<boolean> {
  return (await avisos.pedirPermiso()).concedido;
}
```

```ts
// platform/red/index.ts — hace peticiones, no sabe qué se pide ni qué decirle al usuario si falla
const SERVIDOR = 'https://api.ejemplo.com';
let token: string | null = null;

export const usarToken = (nuevo: string | null) => { token = nuevo; };

let avisarRechazo = () => {};
export const alRechazarToken = (avisar: () => void) => { avisarRechazo = avisar; };

export class ErrorDeRed extends Error {
  estado: number;
  constructor(estado: number) {
    super(`El servidor respondió ${estado}`);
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
// platform/navegacion/index.ts — el único archivo que importa el paquete que navega
import { navegador } from 'marco-navegacion'; // el paquete que use el proyecto

export const navegar = (destino: string, datos: Record<string, string>) => navegador.ir(destino, datos);
```
