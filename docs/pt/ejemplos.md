---
fuente: a4d020fd97833e76303d653a18a168fc5130e521
---
# Modelos

Exemplos tirados de um app de entregas com três features (`reparto`, `seguimiento`, `chat-consumidor`). Substitua os nomes pelos do domínio do projeto. Estão na ordem em que convém escrever uma feature: regras, contrato, dados, caso de uso, tela, API pública e composição. Os nomes estão em espanhol porque são os que a verificação de fronteiras usa, e podem ser traduzidos se também forem alterados no script.

## Regra pura e seu teste

O teste deste exemplo e a configuração que vem depois dele são para o projeto sem executor de testes.

```ts
// features/reparto/model/reglas.ts — sem framework, sem rede, sem plataforma
export interface Ruta { id: string; activa: boolean; pedidoEnCursoId: string | null }

export function iniciarRuta(ruta: Ruta, ubicacionActiva: boolean): Ruta {
  if (ruta.activa) throw new Error('A rota já foi iniciada');
  if (!ubicacionActiva) throw new Error('Ative a localização para iniciar a rota');
  return { ...ruta, activa: true };
}
```

```ts
// features/reparto/model/reglas.test.ts — é executado com: node --test "src/**/*.test.ts"
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { iniciarRuta } from './reglas.ts';

test('não inicia a rota sem localização', () => {
  assert.throws(() => iniciarRuta({ id: 'r1', activa: false, pedidoEnCursoId: null }, false), /localização/);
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
import type { Ruta } from '../model/reglas';

// shortcut: dados em memória porque não há backend definido; substituir pelo cliente real e traduzir aqui o DTO e os erros dele.
const iniciadas = new Set<string>();

export async function obtenerRutaAsignada(): Promise<Ruta> {
  return { id: 'r-1', activa: iniciadas.has('r-1'), pedidoEnCursoId: null };
}

export async function guardarInicio(rutaId: string): Promise<void> {
  iniciadas.add(rutaId);
}
```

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
export function vaciarReparto() {
  sesion++;
  store.escribir(null);
}

export async function cargarRuta() {
  const antes = store.leer(); // enquanto se espera, continua visível
  const pedidaEn = sesion;
  const ruta = await obtenerRutaAsignada();
  if (pedidaEn === sesion && store.leer() === antes) store.escribir(ruta); // se mudou durante a espera, a resposta é antiga
}

export async function iniciarRuta(deps: Pick<DependenciasReparto, 'ubicacionDisponible'>) {
  const ubicacionActiva = await deps.ubicacionDisponible();
  const ruta = store.leer(); // é lido depois do await: a rota pode ter mudado enquanto a permissão era pedida
  if (!ruta) throw new Error('A rota ainda não foi carregada');
  reglas.iniciarRuta(ruta, ubicacionActiva); // valida antes de salvar
  const guardadaEn = sesion;
  await guardarInicio(ruta.id);
  const actual = store.leer();
  if (guardadaEn === sesion && actual) store.escribir({ ...actual, activa: true });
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

`features/reparto/ui/ListaPedidos` recebe por `deps` a parte do contrato que usa (`ubicacionDisponible`). Ao ser mostrada, chama `observarRuta`, conectada com o mecanismo do seu framework, e `cargarRuta`; ao ser fechada, deixa de observar. O botão para iniciar a rota chama `iniciarRuta(deps)` e, se uma carga ou uma regra falharem, mostra a mensagem do erro. Sem regras, sem `data/`, sem escrever no store e sem rotas.

## API pública

```ts
// features/reparto/index.ts
export { ListaPedidos } from './ui/ListaPedidos';
export { DetallePedido } from './ui/DetallePedido';
export { cargarRuta, observarContextoRuta, pedidoAbierto, vaciarReparto } from './model/reparto';
export type { ContextoRuta } from './model/reparto';
export type { DependenciasReparto } from './model/dependencias';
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
// composicion/index.ts — o que as rotas importam
export { iniciarFlujoOperarRuta } from './flujos/operar-ruta';
export { dependenciasChat, dependenciasReparto } from './dependencias';
export { conectarSesion } from './sesion';
```

`app/` chama `conectarSesion(mostrarError)` uma única vez na inicialização, em que `mostrarError` é a função que mostra o erro ao usuário, e espera terminar a leitura da sessão salva antes de mostrar uma tela que carrega dados do usuário; enquanto isso, mostra o estado de carregamento.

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

A rota de um pedido, em `app/`, recebe da navegação o id do pedido e mostra `DetallePedido`, importada de `@/features/reparto`, passando para ela `pedidoId` e `deps={dependenciasReparto}`, de `@/composicion`. Não tem regras, estado nem acesso a dados.

## Capacidade de plataforma

```ts
// platform/ubicacion/index.ts — devolve posições, não sabe o que é um pedido
import * as gps from 'marco-ubicacion'; // o pacote que o projeto usar

export async function ubicacionDisponible(): Promise<boolean> {
  if (!(await gps.servicioActivo())) return false;
  return (await gps.pedirPermiso()).concedido;
}
```
