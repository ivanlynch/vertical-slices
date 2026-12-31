---
fuente: a01f7176ea5bdb15fa672693dd978cc8d4e22328
---

# Modelos

Exemplos de uma aplicação para um consultório. Quem atende vê as consultas do dia e toca em «Iniciar jornada», que só funciona com os avisos ativados. A partir daí a aplicação avisa quando um paciente chega e permite escrever a nota da consulta em andamento. São três features: `jornada`, `sala-de-espera` e `notas`. Substitua os nomes pelos do domínio do projeto. Estão na ordem em que convém escrever uma feature: domínio, portas, caso de uso, infraestrutura, tela, API pública e composição. Os nomes estão em espanhol porque são os que a verificação usa; podem ser traduzidos se também forem mudados no script.

```text
features/jornada/
  index.ts
  dominio/jornada.ts
  aplicacion/puertos.ts
  aplicacion/casos-de-uso/jornada.ts
  infraestructura/api/repositorioJornada.ts
  ui/pantallas/ListaTurnos.ts
```

## Domínio e o seu teste

O teste deste exemplo e a configuração que vem depois são para o projeto sem executor de testes.

```ts
// features/jornada/dominio/jornada.ts — sem framework, sem rede, sem plataforma
export interface Turno { id: string; paciente: string; telefono: string }
export interface Jornada { id: string; iniciada: boolean; turnos: Turno[]; turnoEnCursoId: string | null }

/** Devolve o que muda na jornada ao iniciá-la, ou lança o motivo pelo qual não é possível. */
export function iniciarJornada(jornada: Jornada, avisosActivos: boolean): Pick<Jornada, 'iniciada' | 'turnoEnCursoId'> {
  const [primero] = jornada.turnos;
  if (jornada.iniciada) throw new Error('A jornada já foi iniciada');
  if (!primero) throw new Error('Não há consultas hoje');
  if (!avisosActivos) throw new Error('Ative os avisos para iniciar a jornada');
  return { iniciada: true, turnoEnCursoId: primero.id };
}
```

```ts
// features/jornada/dominio/jornada.test.ts — roda com: node --test "src/**/*.test.ts"
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { iniciarJornada } from './jornada.ts';

const jornada = { id: 'j1', iniciada: false, turnos: [{ id: 't1', paciente: 'Ana', telefono: '555' }], turnoEnCursoId: null };

test('ao iniciar, a primeira consulta fica em andamento', () => {
  assert.deepEqual(iniciarJornada(jornada, true), { iniciada: true, turnoEnCursoId: 't1' });
});

test('não inicia a jornada sem avisos', () => {
  assert.throws(() => iniciarJornada(jornada, false), /avisos/);
});
```

Para importar com a extensão `.ts`, o `tsconfig.json` precisa de uma opção que depende de o `tsc` gerar arquivos: se não gera (`noEmit`), `"allowImportingTsExtensions": true`; se gera, `"rewriteRelativeImportExtensions": true`, que pede TypeScript 5.7 ou posterior e escreve a extensão como `.js` na saída. Também precisa de `"types": ["node"]`, com `@types/node` instalado como devDependency. Os imports de valores entre os arquivos de `dominio/` e `aplicacion/` que um teste carrega levam a extensão, porque o Node não a completa; um `import type` não precisa dela.

## Portas

```ts
// features/jornada/aplicacion/puertos.ts — o que os casos de uso precisam, nas palavras deles
import type { Jornada } from '../dominio/jornada';

/** Cumprida por infraestructura/, desta mesma feature. */
export interface RepositorioJornada {
  obtener(): Promise<Jornada>;
  guardarInicio(jornadaId: string): Promise<void>;
}

/** Cumprida pela composição, com outras features ou platform/. */
export interface DependenciasJornada {
  abrirNota(turnoId: string): void;
  llamar(telefono: string): Promise<void>;
  avisosActivos(): Promise<boolean>;
}
```

## Casos de uso

Recebem o repositório e o store em vez de importá-los, e assim um teste passa outros.

```ts
// features/jornada/aplicacion/casos-de-uso/jornada.ts
import type { Store } from '@/shared/estado';
import { iniciarJornada, type Jornada } from '../../dominio/jornada.ts';
import type { DependenciasJornada, RepositorioJornada } from '../puertos';

export type ContextoJornada = { jornadaId: string; iniciada: boolean; turnoEnCursoId: string | null } | null;

export function crearCasosJornada(repositorio: RepositorioJornada, store: Store<Jornada | null>) {
  let sesion = 0;
  let guardadas = 0; // ações que o backend aceitou
  let enCamino: Promise<void> | null = null; // uma única carga por vez
  let otraVez = false; // alguém pediu para carregar durante a espera

  function vaciar() {
    sesion++;
    enCamino = null; // a nova sessão não espera esta carga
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
        const jornada = await repositorio.obtener(); // durante a espera, a anterior continua visível
        if (pedidaEn !== sesion) return;
        if (guardadas === vistas) store.escribir(jornada);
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

  async function iniciar(deps: Pick<DependenciasJornada, 'avisosActivos'>) {
    const avisos = await deps.avisosActivos();
    const jornada = store.leer(); // lido depois do await: pode ter mudado enquanto se pedia a permissão
    if (!jornada) throw new Error('A jornada ainda não foi carregada');
    const cambio = iniciarJornada(jornada, avisos); // valida antes de salvar
    const guardadaEn = sesion;
    try {
      await repositorio.guardarInicio(jornada.id);
    } catch (e) {
      if (guardadaEn !== sesion) return;
      await cargar().catch(() => {}); // o backend pode ter salvado mesmo assim
      if (guardadaEn !== sesion || store.leer()?.iniciada) return;
      throw e;
    }
    if (guardadaEn !== sesion) return;
    guardadas++; // conta mesmo que a jornada não esteja carregada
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
    /** Consulta pontual que a composição usa para cumprir o contrato de outra feature. */
    turnoEnCurso: (turnoId: string) => store.leer()?.turnoEnCursoId === turnoId,
    /** Estado somente leitura que outros módulos observam através da composição. */
    observarContexto: (alCambiar: (contexto: ContextoJornada) => void) =>
      observar((j) => alCambiar(j && { jornadaId: j.id, iniciada: j.iniciada, turnoEnCursoId: j.turnoEnCursoId })),
  };
}

export type CasosJornada = ReturnType<typeof crearCasosJornada>;
```

```ts
// features/jornada/aplicacion/casos-de-uso/jornada.test.ts — sem rede: o repositório é falso
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearStore } from '../../../../shared/estado/index.ts';
import { crearCasosJornada } from './jornada.ts';

const jornada = { id: 'j1', iniciada: false, turnos: [{ id: 't1', paciente: 'Ana', telefono: '555' }], turnoEnCursoId: null };
const avisosActivos = async () => true;

test('se salvar falha, mostra o erro e a jornada continua sem iniciar', async () => {
  const casos = crearCasosJornada(
    { obtener: async () => jornada, guardarInicio: async () => { throw new Error('Sem conexão'); } },
    crearStore(null),
  );
  await casos.cargar();
  await assert.rejects(casos.iniciar({ avisosActivos }), /Sem conexão/);
  assert.equal(casos.turnoEnCurso('t1'), false);
});
```

## Infraestrutura

```ts
// features/jornada/infraestructura/api/repositorioJornada.ts — cumpre a porta
import { ErrorDeRed, pedir } from '@/platform/red';
import type { RepositorioJornada } from '../../aplicacion/puertos';

// O que o backend envia, com os nomes dele. Não sai deste arquivo.
interface JornadaDTO {
  day_id: string;
  status: 'PENDING' | 'STARTED';
  appointments: { id: string; patient_name: string; phone: string }[];
  current_id: string | null;
}

export const repositorioJornada: RepositorioJornada = {
  async obtener() {
    const dto = await pedir<JornadaDTO>('GET', '/days/today').catch(() => {
      throw new Error('Não foi possível carregar a jornada. Verifique a conexão.');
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
      const repetida = e instanceof ErrorDeRed && e.estado === 409; // o backend rejeita iniciar duas vezes
      throw new Error(repetida ? 'A jornada já foi iniciada' : 'Não foi possível iniciar a jornada. Tente de novo.');
    });
  },
};
```

Se ainda não há backend, o repositório devolve dados em memória, com um comentário `shortcut:` que diga o que substituir. O resto da feature não muda quando chega o real.

## Tela

```ts
// features/jornada/ui/pantallas/ListaTurnos.ts — desenha com as funções do navegador, sem framework
import type { CasosJornada } from '../../aplicacion/casos-de-uso/jornada';
import type { DependenciasJornada } from '../../aplicacion/puertos';
import type { Jornada } from '../../dominio/jornada';

type Casos = Pick<CasosJornada, 'observar' | 'cargar' | 'iniciar'>;

/** Desenha a tela em `raiz` e devolve a função que a fecha. */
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

  // Tudo é calculado junto: um aviso do store não sobrescreve o que a tela sabe.
  function dibujar() {
    aviso.textContent = errorAlIniciar || errorAlCargar || (jornada ? '' : 'Carregando a jornada…');
    iniciar.textContent = jornada?.iniciada ? 'Jornada iniciada' : 'Iniciar jornada';
    iniciar.disabled = guardando || !jornada || jornada.iniciada;
    lista.replaceChildren(...(jornada?.turnos ?? []).map((turno) => {
      const item = document.createElement('li');
      const abrir = document.createElement('button');
      abrir.textContent = turno.paciente;
      abrir.onclick = () => deps.abrirNota(turno.id); // não sabe para qual rota leva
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
    guardando = true; // evita que um segundo toque salve duas vezes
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

Com um framework muda só como se desenha. O resto é igual: recebe os casos de uso e a parte do contrato que usa; ao ser mostrada observa a jornada e a carrega; ao ser fechada deixa de observar e, se uma ação ainda esperava, a ação termina do mesmo jeito, mas a tela já não navega; e se algo falha, mostra a mensagem do erro. Não tem regras, não importa `infraestructura/`, não escreve no store e não conhece rotas. Um aviso do store não reativa uma ação em curso nem apaga o seu erro. Se uma tela continua viva quando outra a cobre ou ao trocar de aba, voltar a ela conta como ser mostrada, então carrega o dado novamente, e enquanto está coberta não navega, como se estivesse fechada. Ela fica sabendo pelo aviso de visibilidade do que o projeto usa para navegar; se esse aviso vem do pacote que navega, a rota o passa para ela.

## API pública

O `index.ts` é o único que junta os casos de uso com a infraestrutura. Nem o repositório nem o store saem da feature.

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

## A feature que consome um contrato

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
  if (!turnoEnCurso) throw new Error('A consulta não está mais em andamento');
  if (!texto.trim()) throw new Error('Escreva a nota');
  return texto.trim();
}
```

```ts
// features/notas/aplicacion/casos-de-uso/guardarNota.ts — não sabe qual feature responde pela consulta
import { prepararNota } from '../../dominio/nota.ts';
import type { DependenciasNotas, RepositorioNotas } from '../puertos';

// a tela gera notaId e o mantém ao tentar de novo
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

## Composição

```ts
// composicion/dependencias/index.ts — o único lugar que conhece features, navegação e plataforma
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
    await cargarJornada(); // a nota pode abrir sem que nenhuma tela tenha carregado a jornada
    return turnoEnCurso(turnoId);
  },
};
```

```ts
// composicion/sesion/index.ts — observarToken, da feature sesion, avisa o token atual e cada mudança, com null ao sair
// cerrarSesion, também de sesion, avisa null antes de esperar qualquer coisa: se antes apagasse o que foi salvo ou falasse com o servidor, o erro da carga rejeitada chegaria a ser mostrado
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
// composicion/index.ts — o que app/ importa
export { dependenciasJornada, dependenciasNotas } from './dependencias';
export { iniciarFlujoAtender } from './flujos/atender';
export { conectarSesion } from './sesion';
```

`app/` chama `conectarSesion(mostrarError)` uma única vez ao iniciar, onde `mostrarError` é a função que mostra o erro ao usuário, e espera terminar a leitura da sessão salva antes de mostrar uma tela que carrega dados do usuário; enquanto isso mostra o estado de carregamento. Para escolher a tela, começa a observar a sessão com `observarToken` depois de chamar `conectarSesion` e de terminar essa leitura: assim `platform/red` já tem o token quando a tela pede os seus dados.

## Fluxo entre features

```ts
// composicion/flujos/atender.ts — jornada não sabe que a sala de espera existe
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

`app/` chama `iniciarFlujoAtender(mostrarError)` uma única vez ao iniciar. Recebe a mesma função porque o fluxo não tem tela. Os comandos são enfileirados porque parar pode chegar enquanto iniciar ainda espera. Além disso, o fluxo recebe um aviso a cada mudança do store, então os comandos que ele chama precisam poder se repetir sem efeito: `recibirPacientes` quando já está recebendo só atualiza o contexto.

## Rota

```ts
// app/rutas/turnos.ts — junta a tela com o que ela precisa
import { dependenciasJornada } from '@/composicion';
import { abrirListaTurnos } from '@/features/jornada';

export const rutaTurnos = (raiz: HTMLElement) => abrirListaTurnos(raiz, dependenciasJornada);
```

Não tem regras, estado nem acesso a dados.

## Capacidades de plataforma

```ts
// platform/avisos/index.ts — pede permissão para avisar, não sabe o que é uma consulta
import * as avisos from 'marco-avisos'; // o pacote que o projeto usar

export async function avisosActivos(): Promise<boolean> {
  return (await avisos.pedirPermiso()).concedido;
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
