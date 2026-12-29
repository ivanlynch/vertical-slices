# Plantillas

Ejemplos tomados de una app de reparto. Quien reparte ve los pedidos del día y toca «Iniciar ruta», que solo funciona con la ubicación activa. Desde ese momento la app registra por dónde va y le permite escribirle a quien recibe el pedido en curso. Son tres features: `reparto`, `seguimiento` y `chat-consumidor`. Reemplazá los nombres por los del dominio del proyecto. Están en el orden en que conviene escribir una feature: reglas, contrato, datos, caso de uso, pantalla, API pública y composición.

## Regla pura y su test

El test de este ejemplo y la configuración que le sigue son para el proyecto sin corredor de tests.

```ts
// features/reparto/model/reglas.ts — sin framework, sin red, sin plataforma
export interface Pedido { id: string; direccion: string }
export interface Ruta { id: string; activa: boolean; pedidos: Pedido[]; pedidoEnCursoId: string | null }

/** Devuelve lo que cambia en la ruta al iniciarla, o lanza el motivo por el que no se puede. */
export function iniciarRuta(ruta: Ruta, ubicacionActiva: boolean): Pick<Ruta, 'activa' | 'pedidoEnCursoId'> {
  const [primero] = ruta.pedidos;
  if (ruta.activa) throw new Error('La ruta ya está iniciada');
  if (!primero) throw new Error('La ruta no tiene pedidos');
  if (!ubicacionActiva) throw new Error('Activá la ubicación para iniciar la ruta');
  return { activa: true, pedidoEnCursoId: primero.id };
}
```

```ts
// features/reparto/model/reglas.test.ts — se corre con: node --test "src/**/*.test.ts"
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { iniciarRuta } from './reglas.ts';

const ruta = { id: 'r1', activa: false, pedidos: [{ id: 'p1', direccion: 'Mitre 120' }], pedidoEnCursoId: null };

test('al iniciar, el primer pedido queda en curso', () => {
  assert.deepEqual(iniciarRuta(ruta, true), { activa: true, pedidoEnCursoId: 'p1' });
});

test('no inicia la ruta sin ubicación', () => {
  assert.throws(() => iniciarRuta(ruta, false), /ubicación/);
});
```

Para importar con extensión `.ts` en el test, el `tsconfig.json` necesita una opción que depende de si `tsc` genera archivos: si no los genera (`noEmit`), `"allowImportingTsExtensions": true`; si los genera, `"rewriteRelativeImportExtensions": true`, que pide TypeScript 5.7 o posterior y escribe la extensión como `.js` en la salida. También necesita `"types": ["node"]`, con `@types/node` instalado como devDependency. Los imports de valores entre los archivos de `model/` que carga el test también llevan la extensión, como `import { enHorario } from './horario.ts'`, porque Node no la completa; un `import type` no la necesita.

## Contrato definido por la feature

```ts
// features/reparto/model/dependencias.ts
export interface DependenciasReparto {
  abrirPedido(pedidoId: string): void;
  abrirChat(pedidoId: string): void;
  abrirMapa(direccion: string): Promise<void>;
  ubicacionDisponible(): Promise<boolean>;
}
```

## Datos

```ts
// features/reparto/data/rutas.ts — de model solo importa tipos
import { ErrorDeRed, pedir } from '@/platform/red';
import type { Ruta } from '../model/reglas';

// Lo que manda el backend, con sus nombres. No sale de este archivo.
interface RutaDTO {
  route_id: string;
  status: 'PENDING' | 'STARTED';
  stops: { order_id: string; address: string }[];
  current_order_id: string | null;
}

export async function obtenerRutaAsignada(): Promise<Ruta> {
  const dto = await pedir<RutaDTO>('GET', '/routes/today').catch(() => {
    throw new Error('No se pudo cargar la ruta. Revisá la conexión.');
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
    const repetida = e instanceof ErrorDeRed && e.estado === 409; // el backend rechaza iniciar dos veces
    throw new Error(repetida ? 'La ruta ya está iniciada' : 'No se pudo iniciar la ruta. Probá de nuevo.');
  });
}
```

Si todavía no hay backend, estas mismas funciones devuelven datos en memoria, con un comentario `shortcut:` que diga qué reemplazar. El resto de la feature no cambia cuando llega el real.

## Caso de uso con estado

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
let guardadas = 0; // acciones que el backend aceptó
let enCamino: Promise<void> | null = null; // una sola carga a la vez
let otraVez = false; // alguien pidió cargar mientras se esperaba

export function vaciarReparto() {
  sesion++;
  enCamino = null; // la sesión nueva no espera esta carga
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
      const ruta = await obtenerRutaAsignada(); // mientras se espera, se sigue viendo la anterior
      if (pedidaEn !== sesion) return;
      if (guardadas === vistas) store.escribir(ruta);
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

export async function iniciarRuta(deps: Pick<DependenciasReparto, 'ubicacionDisponible'>) {
  const ubicacionActiva = await deps.ubicacionDisponible();
  const ruta = store.leer(); // se lee después del await: la ruta pudo cambiar mientras se pedía el permiso
  if (!ruta) throw new Error('Todavía no se cargó la ruta');
  const cambio = reglas.iniciarRuta(ruta, ubicacionActiva); // valida antes de guardar
  const guardadaEn = sesion;
  try {
    await guardarInicio(ruta.id);
  } catch (e) {
    if (guardadaEn !== sesion) return;
    await cargarRuta().catch(() => {}); // el backend pudo guardarlo igual
    if (guardadaEn !== sesion || store.leer()?.activa) return;
    throw e;
  }
  if (guardadaEn !== sesion) return;
  guardadas++; // cuenta aunque la ruta no esté cargada
  const actual = store.leer();
  if (actual) store.escribir({ ...actual, ...cambio });
}

/** Consulta puntual que la composición usa para cumplir el contrato de otra feature. */
export const pedidoAbierto = (pedidoId: string) => store.leer()?.pedidoEnCursoId === pedidoId;

/** Estado de solo lectura que otros módulos pueden observar a través de la composición. */
export type ContextoRuta = { rutaId: string; activa: boolean; pedidoEnCursoId: string | null } | null;

export function observarContextoRuta(alCambiar: (contexto: ContextoRuta) => void): () => void {
  return observarRuta((r) => alCambiar(r && { rutaId: r.id, activa: r.activa, pedidoEnCursoId: r.pedidoEnCursoId }));
}
```

## Pantalla

```ts
// features/reparto/ui/ListaPedidos.ts — dibuja con las funciones del navegador, sin framework
import type { DependenciasReparto } from '../model/dependencias';
import type { Ruta } from '../model/reglas';
import { cargarRuta, iniciarRuta, observarRuta } from '../model/reparto';

type Deps = Pick<DependenciasReparto, 'abrirPedido' | 'ubicacionDisponible'>;

/** Dibuja la pantalla en `raiz` y devuelve la función que la cierra. */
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

  // Todo se calcula junto: un aviso del store no pisa lo que la pantalla sabe.
  function dibujar() {
    aviso.textContent = errorAlIniciar || errorAlCargar || (ruta ? '' : 'Cargando la ruta…');
    iniciar.textContent = ruta?.activa ? 'Ruta iniciada' : 'Iniciar ruta';
    iniciar.disabled = guardando || !ruta || ruta.activa;
    lista.replaceChildren(...(ruta?.pedidos ?? []).map((pedido) => {
      const item = document.createElement('li');
      const abrir = document.createElement('button');
      abrir.textContent = pedido.direccion;
      abrir.onclick = () => deps.abrirPedido(pedido.id); // no sabe a qué ruta lleva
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
    guardando = true; // evita que un segundo toque lo guarde dos veces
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

Con un framework cambia solo cómo se dibuja. Lo demás es igual: recibe por `deps` la parte del contrato que usa; al mostrarse observa la ruta y la carga; al cerrarse deja de observar y, si una acción todavía esperaba, la acción termina igual, pero la pantalla ya no navega; y si algo falla, muestra el mensaje del error. No tiene reglas, no importa `data/`, no escribe el store y no conoce rutas. Un aviso del store no reactiva una acción en curso ni borra su error. Si una pantalla sigue viva cuando otra la tapa o al cambiar de pestaña, volver a ella cuenta como mostrarse, así que vuelve a cargar el dato, y mientras está tapada no navega, igual que si estuviera cerrada. Se entera por el aviso de visibilidad de lo que el proyecto usa para navegar; si ese aviso sale del paquete que navega, se lo pasa la ruta.

## API pública

```ts
// features/reparto/index.ts
export { ListaPedidos } from './ui/ListaPedidos';
export { DetallePedido } from './ui/DetallePedido';
export { cargarRuta, observarContextoRuta, pedidoAbierto, vaciarReparto } from './model/reparto';
export type { ContextoRuta } from './model/reparto';
export type { DependenciasReparto } from './model/dependencias';
```

## La feature que consume un contrato

```ts
// features/chat-consumidor/model/dependencias.ts — lo que el chat necesita, dicho en sus palabras
export interface DependenciasChat {
  pedidoAbierto(pedidoId: string): Promise<boolean>;
}
```

```ts
// features/chat-consumidor/model/reglas.ts
export function prepararMensaje(texto: string, pedidoAbierto: boolean): string {
  if (!pedidoAbierto) throw new Error('El pedido ya no está en curso');
  if (!texto.trim()) throw new Error('Escribí un mensaje');
  return texto.trim();
}
```

```ts
// features/chat-consumidor/model/mensajes.ts — no sabe qué feature responde por el pedido
import { guardarMensaje } from '../data/mensajes';
import type { DependenciasChat } from './dependencias';
import { prepararMensaje } from './reglas';

// mensajeId lo genera la pantalla y lo conserva al reintentar
export async function enviarMensaje(deps: DependenciasChat, pedidoId: string, mensajeId: string, texto: string) {
  const mensaje = prepararMensaje(texto, await deps.pedidoAbierto(pedidoId));
  await guardarMensaje(pedidoId, mensajeId, mensaje);
}
```

## Composición

```ts
// composicion/dependencias.ts — único lugar que conoce features, navegación y plataforma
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
    await cargarRuta(); // el chat puede abrirse sin que ninguna pantalla haya cargado la ruta
    return pedidoAbierto(pedidoId);
  },
};
```

```ts
// composicion/sesion.ts — observarToken, de la feature sesion, avisa el token actual y cada cambio, con null al salir
// cerrarSesion, también de sesion, avisa null antes de esperar nada: si primero borrara lo guardado o le hablara al servidor, el error de la carga rechazada alcanzaría a mostrarse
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
// composicion/index.ts — lo que importan las rutas
export { iniciarFlujoOperarRuta } from './flujos/operar-ruta';
export { dependenciasChat, dependenciasReparto } from './dependencias';
export { conectarSesion } from './sesion';
```

`app/` llama a `conectarSesion(mostrarError)` una sola vez al arrancar, donde `mostrarError` es la función que muestra el error al usuario, y espera a que termine la lectura de la sesión guardada antes de mostrar una pantalla que carga datos del usuario; mientras tanto muestra el estado de carga. Para elegir la pantalla, empieza a observar la sesión con `observarToken` después de llamar a `conectarSesion` y de que termine esa lectura: así `platform/red` ya tiene el token cuando la pantalla pide sus datos.

## Flujo entre features

```ts
// composicion/flujos/operar-ruta.ts — reparto no sabe que seguimiento existe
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

`app/` llama a `iniciarFlujoOperarRuta(mostrarError)` una sola vez al arrancar. Recibe la misma función porque el flujo no tiene pantalla. Los comandos se encolan porque detener puede llegar mientras iniciar todavía espera. Además, el flujo recibe un aviso por cada cambio del store, así que los comandos que llama tienen que poder repetirse sin efecto: `iniciarSeguimiento` con el seguimiento ya activo solo actualiza el contexto.

## Ruta

```ts
// app/pedido.ts — la ruta de un pedido: junta la pantalla con lo que necesita
import { dependenciasReparto } from '@/composicion';
import { DetallePedido } from '@/features/reparto';

export const abrirRutaPedido = (raiz: HTMLElement, datos: { id: string }) =>
  DetallePedido(raiz, { pedidoId: datos.id, deps: dependenciasReparto });
```

La navegación le da el id del pedido. No tiene reglas, estado ni acceso a datos.

## Capacidades de plataforma

```ts
// platform/ubicacion/index.ts — devuelve posiciones, no sabe qué es un pedido
import * as gps from 'marco-ubicacion'; // el paquete que use el proyecto

export async function ubicacionDisponible(): Promise<boolean> {
  if (!(await gps.servicioActivo())) return false;
  return (await gps.pedirPermiso()).concedido;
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
