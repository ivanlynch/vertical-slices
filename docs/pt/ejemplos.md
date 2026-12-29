---
fuente: f933edfbfdda10fe437dd1e9acfdbb1232073ba7
---
# Modelos

Exemplos tirados de um app de entregas. Quem entrega vê os pedidos do dia e toca em «Iniciar rota», que só funciona com a localização ativa. A partir desse momento, o app registra por onde a pessoa vai e permite que ela escreva a quem recebe o pedido em andamento. São três features: `reparto`, `seguimiento` e `chat-consumidor`. Substitua os nomes pelos do domínio do projeto. Estão na ordem em que convém escrever uma feature: regras, contrato, dados, caso de uso, tela, API pública e composição. Os nomes estão em espanhol porque são os que a verificação de fronteiras usa, e podem ser traduzidos se também forem alterados no script.

## Regra pura e seu teste

O teste deste exemplo e a configuração que vem depois dele são para o projeto sem executor de testes.

```ts
// features/reparto/model/reglas.ts — sem framework, sem rede, sem plataforma
export interface Pedido { id: string; direccion: string }
export interface Ruta { id: string; activa: boolean; pedidos: Pedido[]; pedidoEnCursoId: string | null }

/** Devolve o que muda na rota ao iniciá-la, ou lança o motivo pelo qual não é possível. */
export function iniciarRuta(ruta: Ruta, ubicacionActiva: boolean): Pick<Ruta, 'activa' | 'pedidoEnCursoId'> {
  const [primero] = ruta.pedidos;
  if (ruta.activa) throw new Error('A rota já foi iniciada');
  if (!primero) throw new Error('A rota não tem pedidos');
  if (!ubicacionActiva) throw new Error('Ative a localização para iniciar a rota');
  return { activa: true, pedidoEnCursoId: primero.id };
}
```

```ts
// features/reparto/model/reglas.test.ts — é executado com: node --test "src/**/*.test.ts"
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { iniciarRuta } from './reglas.ts';

const ruta = { id: 'r1', activa: false, pedidos: [{ id: 'p1', direccion: 'Mitre 120' }], pedidoEnCursoId: null };

test('ao iniciar, o primeiro pedido fica em andamento', () => {
  assert.deepEqual(iniciarRuta(ruta, true), { activa: true, pedidoEnCursoId: 'p1' });
});

test('não inicia a rota sem localização', () => {
  assert.throws(() => iniciarRuta(ruta, false), /localização/);
});
```

Para importar com a extensão `.ts` no teste, o `tsconfig.json` precisa de uma opção que depende de o `tsc` gerar arquivos ou não: se não gera (`noEmit`), `"allowImportingTsExtensions": true`; se gera, `"rewriteRelativeImportExtensions": true`, que exige TypeScript 5.7 ou posterior e escreve a extensão como `.js` na saída. Também precisa de `"types": ["node"]`, com `@types/node` instalado como devDependency. Os imports de valores entre os arquivos de `model/` que o teste carrega também levam a extensão, como `import { enHorario } from './horario.ts'`, porque o Node não a completa; um `import type` não precisa dela.

## Contrato definido pela feature

```ts
// features/reparto/model/dependencias.ts
export interface DependenciasReparto {
  abrirPedido(pedidoId: string): void;
  abrirChat(pedidoId: string): void;
  abrirMapa(direccion: string): Promise<void>;
  ubicacionDisponible(): Promise<boolean>;
}
```

## Dados

```ts
// features/reparto/data/rutas.ts — de model importa apenas tipos
import { ErrorDeRed, pedir } from '@/platform/red';
import type { Ruta } from '../model/reglas';

// O que o backend manda, com os nomes dele. Não sai deste arquivo.
interface RutaDTO {
  route_id: string;
  status: 'PENDING' | 'STARTED';
  stops: { order_id: string; address: string }[];
  current_order_id: string | null;
}

export async function obtenerRutaAsignada(): Promise<Ruta> {
  const dto = await pedir<RutaDTO>('GET', '/routes/today').catch(() => {
    throw new Error('Não foi possível carregar a rota. Verifique a conexão.');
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
    const repetida = e instanceof ErrorDeRed && e.estado === 409; // o backend rejeita iniciar duas vezes
    throw new Error(repetida ? 'A rota já foi iniciada' : 'Não foi possível iniciar a rota. Tente de novo.');
  });
}
```

Se ainda não há backend, essas mesmas funções devolvem dados em memória, com um comentário `shortcut:` que diga o que substituir. O resto da feature não muda quando o real chegar.

## Caso de uso com estado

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
let guardadas = 0; // ações que o backend aceitou
let enCamino: Promise<void> | null = null; // uma única carga por vez
let otraVez = false; // alguém pediu para carregar enquanto se esperava

export function vaciarReparto() {
  sesion++;
  enCamino = null; // a sessão nova não espera esta carga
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
      const ruta = await obtenerRutaAsignada(); // enquanto se espera, a anterior continua visível
      if (pedidaEn !== sesion) return;
      if (guardadas === vistas) store.escribir(ruta);
      else otraVez = true; // a resposta é antiga
    } catch (e) {
      if (pedidaEn !== sesion) return; // o erro de outra sessão é descartado
      if (otraVez) continue;
      enCamino = null;
      throw e;
    }
  }
  enCamino = null;
}

export async function iniciarRuta(deps: Pick<DependenciasReparto, 'ubicacionDisponible'>) {
  const ubicacionActiva = await deps.ubicacionDisponible();
  const ruta = store.leer(); // é lido depois do await: a rota pode ter mudado enquanto a permissão era pedida
  if (!ruta) throw new Error('A rota ainda não foi carregada');
  const cambio = reglas.iniciarRuta(ruta, ubicacionActiva); // valida antes de salvar
  const guardadaEn = sesion;
  try {
    await guardarInicio(ruta.id);
  } catch (e) {
    if (guardadaEn !== sesion) return;
    await cargarRuta().catch(() => {}); // o backend pode ter salvado mesmo assim
    if (guardadaEn !== sesion || store.leer()?.activa) return;
    throw e;
  }
  if (guardadaEn !== sesion) return;
  guardadas++; // conta mesmo que a rota não esteja carregada
  const actual = store.leer();
  if (actual) store.escribir({ ...actual, ...cambio });
}

/** Consulta pontual que a composição usa para cumprir o contrato de outra feature. */
export const pedidoAbierto = (pedidoId: string) => store.leer()?.pedidoEnCursoId === pedidoId;

/** Estado somente leitura que outros módulos podem observar por meio da composição. */
export type ContextoRuta = { rutaId: string; activa: boolean; pedidoEnCursoId: string | null } | null;

export function observarContextoRuta(alCambiar: (contexto: ContextoRuta) => void): () => void {
  return observarRuta((r) => alCambiar(r && { rutaId: r.id, activa: r.activa, pedidoEnCursoId: r.pedidoEnCursoId }));
}
```

## Tela

```ts
// features/reparto/ui/ListaPedidos.ts — desenha com as funções do navegador, sem framework
import type { DependenciasReparto } from '../model/dependencias';
import type { Ruta } from '../model/reglas';
import { cargarRuta, iniciarRuta, observarRuta } from '../model/reparto';

type Deps = Pick<DependenciasReparto, 'abrirPedido' | 'ubicacionDisponible'>;

/** Desenha a tela em `raiz` e devolve a função que a fecha. */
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

  // Tudo é calculado junto: um aviso do store não apaga o que a tela já sabe.
  function dibujar() {
    aviso.textContent = errorAlIniciar || errorAlCargar || (ruta ? '' : 'Carregando a rota…');
    iniciar.textContent = ruta?.activa ? 'Rota iniciada' : 'Iniciar rota';
    iniciar.disabled = guardando || !ruta || ruta.activa;
    lista.replaceChildren(...(ruta?.pedidos ?? []).map((pedido) => {
      const item = document.createElement('li');
      const abrir = document.createElement('button');
      abrir.textContent = pedido.direccion;
      abrir.onclick = () => deps.abrirPedido(pedido.id); // não sabe para qual rota leva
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
    guardando = true; // evita que um segundo toque salve duas vezes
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

Com um framework, muda apenas como se desenha. O resto é igual: recebe por `deps` a parte do contrato que usa; ao ser mostrada, observa a rota e a carrega; ao ser fechada, deixa de observar e, se uma ação ainda estiver esperando, a ação termina do mesmo jeito, mas a tela já não navega; e, se algo falhar, mostra a mensagem do erro. Não tem regras, não importa `data/`, não escreve no store e não conhece rotas. Um aviso do store não reativa uma ação em andamento nem apaga o erro dela. Se uma tela continua viva quando outra a cobre ou quando se troca de aba, voltar a ela conta como ser mostrada, então ela volta a carregar o dado, e enquanto está coberta não navega, do mesmo jeito que se estivesse fechada. Ela fica sabendo pelo aviso de visibilidade daquilo que o projeto usa para navegar; se esse aviso vem do pacote que navega, é a rota que o passa para ela.

## API pública

```ts
// features/reparto/index.ts
export { ListaPedidos } from './ui/ListaPedidos';
export { DetallePedido } from './ui/DetallePedido';
export { cargarRuta, observarContextoRuta, pedidoAbierto, vaciarReparto } from './model/reparto';
export type { ContextoRuta } from './model/reparto';
export type { DependenciasReparto } from './model/dependencias';
```

## A feature que consome um contrato

```ts
// features/chat-consumidor/model/dependencias.ts — o que o chat precisa, dito com as palavras dele
export interface DependenciasChat {
  pedidoAbierto(pedidoId: string): Promise<boolean>;
}
```

```ts
// features/chat-consumidor/model/reglas.ts
export function prepararMensaje(texto: string, pedidoAbierto: boolean): string {
  if (!pedidoAbierto) throw new Error('O pedido não está mais em andamento');
  if (!texto.trim()) throw new Error('Escreva uma mensagem');
  return texto.trim();
}
```

```ts
// features/chat-consumidor/model/mensajes.ts — não sabe qual feature responde pelo pedido
import { guardarMensaje } from '../data/mensajes';
import type { DependenciasChat } from './dependencias';
import { prepararMensaje } from './reglas';

// mensajeId é gerado pela tela, que o mantém ao tentar de novo
export async function enviarMensaje(deps: DependenciasChat, pedidoId: string, mensajeId: string, texto: string) {
  const mensaje = prepararMensaje(texto, await deps.pedidoAbierto(pedidoId));
  await guardarMensaje(pedidoId, mensajeId, mensaje);
}
```

## Composição

```ts
// composicion/dependencias.ts — único lugar que conhece features, navegação e plataforma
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
    await cargarRuta(); // o chat pode ser aberto sem que nenhuma tela tenha carregado a rota
    return pedidoAbierto(pedidoId);
  },
};
```

```ts
// composicion/sesion.ts — observarToken, da feature sesion, informa o token atual e cada mudança, com null ao sair
// cerrarSesion, também de sesion, informa null antes de esperar qualquer coisa: se primeiro apagasse o que está salvo ou falasse com o servidor, o erro da carga rejeitada chegaria a ser mostrado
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
// composicion/index.ts — o que as rotas importam
export { iniciarFlujoOperarRuta } from './flujos/operar-ruta';
export { dependenciasChat, dependenciasReparto } from './dependencias';
export { conectarSesion } from './sesion';
```

`app/` chama `conectarSesion(mostrarError)` uma única vez na inicialização, em que `mostrarError` é a função que mostra o erro ao usuário, e espera terminar a leitura da sessão salva antes de mostrar uma tela que carrega dados do usuário; enquanto isso, mostra o estado de carregamento. Para escolher a tela, começa a observar a sessão com `observarToken` depois de chamar `conectarSesion` e de essa leitura terminar: assim `platform/red` já tem o token quando a tela pede os dados dela.

## Fluxo entre features

```ts
// composicion/flujos/operar-ruta.ts — reparto não sabe que seguimiento existe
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

`app/` chama `iniciarFlujoOperarRuta(mostrarError)` uma única vez na inicialização. Ele recebe a mesma função porque o fluxo não tem tela. Os comandos são enfileirados porque o de parar pode chegar enquanto o de iniciar ainda está esperando. Além disso, o fluxo recebe um aviso a cada mudança do store, então os comandos que ele chama precisam poder ser repetidos sem efeito: `iniciarSeguimiento` com o acompanhamento já ativo apenas atualiza o contexto.

## Rota

```ts
// app/pedido.ts — a rota de um pedido: junta a tela com o que ela precisa
import { dependenciasReparto } from '@/composicion';
import { DetallePedido } from '@/features/reparto';

export const abrirRutaPedido = (raiz: HTMLElement, datos: { id: string }) =>
  DetallePedido(raiz, { pedidoId: datos.id, deps: dependenciasReparto });
```

A navegação lhe dá o id do pedido. Não tem regras, estado nem acesso a dados.

## Capacidades de plataforma

```ts
// platform/ubicacion/index.ts — devolve posições, não sabe o que é um pedido
import * as gps from 'marco-ubicacion'; // o pacote que o projeto usar

export async function ubicacionDisponible(): Promise<boolean> {
  if (!(await gps.servicioActivo())) return false;
  return (await gps.pedirPermiso()).concedido;
}
```

```ts
// platform/red/index.ts — faz requisições, não sabe o que se pede nem o que dizer ao usuário se falhar
const SERVIDOR = 'https://api.ejemplo.com';
let token: string | null = null;

export const usarToken = (nuevo: string | null) => { token = nuevo; };

let avisarRechazo = () => {};
export const alRechazarToken = (avisar: () => void) => { avisarRechazo = avisar; };

export class ErrorDeRed extends Error {
  estado: number;
  constructor(estado: number) {
    super(`O servidor respondeu ${estado}`);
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
// platform/navegacion/index.ts — o único arquivo que importa o pacote que navega
import { navegador } from 'marco-navegacion'; // o pacote que o projeto usar

export const navegar = (destino: string, datos: Record<string, string>) => navegador.ir(destino, datos);
```
