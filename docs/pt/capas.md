---
fuente: 8de0a1ca58c90c727a89df00354771c63648e915
---

# As camadas

Cada parte tem uma responsabilidade e coisas que não faz. Os exemplos seguem uma única ação, adicionar um produto ao carrinho, de dentro para fora.

## Clean Architecture dentro de cada feature

Cada feature tem quatro pastas, e as dependências vão em direção ao domínio. Assim cada uma é testada sozinha.

```mermaid
flowchart LR
  ui --> aplicacion --> dominio
  infraestructura --> aplicacion
  infraestructura --> dominio
  infraestructura --> platform
```

| Pasta | Responsabilidade | É testada |
|---|---|---|
| `dominio/` | Decidir o que é permitido | Sem simular nada |
| `aplicacion/` | Ordenar os passos de cada ação | Com uma infraestrutura falsa |
| `infraestructura/` | Falar com o servidor ou o dispositivo | Contra um servidor simulado |
| `ui/` | Mostrar e escutar a pessoa | Com casos de uso falsos |

O caso de uso não importa a infraestrutura: declara uma interface, a **porta**, e a recebe como parâmetro.

## O percurso de uma ação

```mermaid
sequenceDiagram
  participant U as ui
  participant A as aplicacion
  participant D as dominio
  participant I as infraestructura
  participant C as composicion
  U->>A: agregarProducto(id)
  A->>C: stockDe(id), por uma porta
  C-->>A: 3 unidades
  A->>D: agregar(items, id, 3)
  D-->>A: itens novos
  A->>I: guardar(items), por uma porta
  I-->>A: salvo
  A-->>U: o carrinho mudou
```

## Dentro de uma feature

### `dominio/`: as decisões

Tipos e funções puras: recebem dados e devolvem um resultado ou explicam por que não é possível. Não importam nada de fora.

```ts
// features/carrito/dominio/agregar.ts
export type Item = { productoId: string; cantidad: number };

export function agregar(items: Item[], productoId: string, stock: number): Item[] {
  const actual = items.find((i) => i.productoId === productoId);
  const cantidad = (actual?.cantidad ?? 0) + 1;
  if (cantidad > stock) throw new Error('Não há mais unidades');
  return [...items.filter((i) => i !== actual), { productoId, cantidad }];
}
```

A mesma camada em uma aplicação de consultas médicas:

```ts
// features/reservas/dominio/cancelar.ts
export function puedeCancelar(horasHastaElTurno: number): void {
  if (horasHastaElTurno < 24) throw new Error('Cancele com um dia de antecedência');
}
```

Não vai aqui: chamar o servidor, mostrar uma mensagem nem saber qual tela está aberta.

### `aplicacion/`: os passos de cada ação

Primeiro as portas: o que a feature precisa e não consegue resolver sozinha, nas suas próprias palavras.

```ts
// features/carrito/aplicacion/puertos.ts
import type { Item } from '../dominio/agregar';

/** Cumprida por infraestructura/, desta mesma feature. */
export interface RepositorioCarrito {
  guardar(items: Item[]): Promise<void>;
}

/** Cumprida pela composição. */
export interface DependenciasCarrito {
  stockDe(productoId: string): Promise<number>;
}
```

Depois o caso de uso: pede o que falta, deixa o domínio decidir e salva. Não decide nada por conta própria.

```ts
// features/carrito/aplicacion/casos-de-uso/agregarProducto.ts
import type { Store } from '@/shared/estado';
import { agregar, type Item } from '../../dominio/agregar.ts';
import type { DependenciasCarrito, RepositorioCarrito } from '../puertos';

export function crearAgregarProducto(repositorio: RepositorioCarrito, items: Store<Item[]>) {
  return async (productoId: string, deps: DependenciasCarrito) => {
    const stock = await deps.stockDe(productoId);
    const nuevos = agregar(items.leer(), productoId, stock); // lido depois da espera
    await repositorio.guardar(nuevos);
    items.escribir(nuevos);
  };
}
```

Como recebe o repositório, é testado sem rede:

```ts
// features/carrito/aplicacion/casos-de-uso/agregarProducto.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearStore } from '../../../../shared/estado/index.ts';
import { crearAgregarProducto } from './agregarProducto.ts';

test('não salva sem estoque', async () => {
  let guardados = 0;
  const agregar = crearAgregarProducto({ guardar: async () => { guardados++; } }, crearStore([]));
  await assert.rejects(agregar('p1', { stockDe: async () => 0 }), /Não há/);
  assert.equal(guardados, 0);
});
```

É a versão curta: o que fazer se salvar falha ou há dois toques seguidos está nas [regras](./reglas).

Não vai aqui: o `fetch`, os nomes que o backend usa nem nada da tela.

### `infraestructura/`: a conversa com o lado de fora

Cumpre as portas da sua feature. Fala com o servidor ou o dispositivo e traduz nomes, formatos e erros.

```ts
// features/carrito/infraestructura/api/repositorioCarrito.ts
import { pedir } from '@/platform/red';
import type { RepositorioCarrito } from '../../aplicacion/puertos';

export const repositorioCarrito: RepositorioCarrito = {
  async guardar(items) {
    const cuerpo = items.map((i) => ({ product_id: i.productoId, qty: i.cantidad }));
    await pedir('POST', '/cart', cuerpo).catch(() => {
      throw new Error('Não foi possível salvar o carrinho');
    });
  },
};
```

Não vai aqui: decidir o que é permitido.

Não é o mesmo que `platform/`: `infraestructura/` é de uma única feature e sabe o que se salva; `platform/` é usada por todas e só sabe como se envia.

### `ui/`: o que se vê e se toca

Mostra o que acontece e avisa o que a pessoa fez. É a única camada que conhece o framework de interface; aqui se usa o navegador sem nenhum.

```ts
// features/carrito/ui/componentes/BotonAgregar.ts
export function BotonAgregar(raiz: HTMLElement, alAgregar: () => Promise<void>) {
  const boton = document.createElement('button');
  const aviso = document.createElement('p');
  aviso.role = 'alert';
  boton.textContent = 'Adicionar ao carrinho';
  boton.onclick = () => {
    boton.disabled = true; // evita salvar duas vezes
    aviso.textContent = '';
    alAgregar()
      .catch((e: Error) => { aviso.textContent = e.message; })
      .finally(() => { boton.disabled = false; });
  };
  raiz.append(boton, aviso);
}
```

Não vai aqui: a regra do estoque, a requisição ao servidor nem a navegação.

### `index.ts`: a API pública

A porta de entrada da feature e o único lugar que junta as suas camadas. O que não está aqui é privado: ninguém de fora vê o repositório nem o estado.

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

## Em volta das features

### `composicion/`: quem fala com quem

O único lugar que conhece todas as features. Cumpre cada porta com o que outra feature torna público ou com `platform/`.

```ts
// composicion/dependencias/index.ts
import type { DependenciasCarrito } from '@/features/carrito';
import { consultarStock } from '@/features/catalogo';

export const dependenciasCarrito: DependenciasCarrito = { stockDe: consultarStock };
```

```ts
// composicion/index.ts — o que app/ importa
export { dependenciasCarrito } from './dependencias';
```

Quando uma mudança em uma feature precisa provocar algo em outra sem uma tela no meio, se escreve um **fluxo**:

```ts
// composicion/flujos/vaciarAlPagar.ts
import { vaciarCarrito } from '@/features/carrito';
import { observarPagoAprobado } from '@/features/pagos';

export const vaciarAlPagar = () => observarPagoAprobado(vaciarCarrito);
```

Não vai aqui: regras de negócio. Se aparece um `if` sobre o estoque ou o preço, ele pertence a uma feature.

### `app/`: a entrada

Inicia a aplicação, inicia os fluxos e define o que se mostra em cada endereço.

```ts
// app/rutas/producto.ts
import { dependenciasCarrito } from '@/composicion';
import { mostrarBotonAgregar } from '@/features/carrito';

export const rutaProducto = (raiz: HTMLElement, id: string) => mostrarBotonAgregar(raiz, id, dependenciasCarrito);
```

### `platform/`: o técnico

Envolve a rede, o armazenamento, a câmera ou a navegação. Sabe como se faz, nunca para quê.

```ts
// platform/almacenamiento/index.ts
export const guardarTexto = (clave: string, valor: string) => localStorage.setItem(clave, valor);
export const leerTexto = (clave: string) => localStorage.getItem(clave);
```

### `shared/`: o genérico

Componentes visuais e utilidades com o mesmo significado em toda a aplicação. Um `Boton` vai aqui; um `BotonAgregarAlCarrito` é da sua feature.

## As mesmas camadas em outras aplicações

| Parte | Consultas médicas | Tarefas em equipe |
|---|---|---|
| Feature | `reservas` | `tareas` |
| Regra | Não se cancela com menos de um dia de antecedência | Não se fecha uma tarefa com subtarefas abertas |
| Caso de uso | Reservar uma consulta | Atribuir uma tarefa |
| Porta | `horarioLibre(medicoId, hora)`, cumprida por `agenda` | `esMiembro(usuarioId)`, cumprida por `equipo` |
| Estado | As consultas do paciente | As tarefas do quadro |
| `infraestructura/` | Traduz a consulta que o servidor devolve | Guarda uma cópia para usar sem conexão |
| `platform/` | Notificações | Armazenamento |
| Fluxo | Ao reservar, programar o lembrete | Ao atribuir, avisar a pessoa |

## Onde coloco isto

| Se é | Vai em |
|---|---|
| Uma decisão do negócio | `features/<x>/dominio/` |
| A ordem dos passos de uma ação | `features/<x>/aplicacion/casos-de-uso/` |
| Algo que preciso de fora | `features/<x>/aplicacion/puertos.ts` |
| Um dado compartilhado entre telas | `features/<x>/aplicacion/` |
| Falar com o servidor | `features/<x>/infraestructura/` |
| Uma tela ou um componente próprio | `features/<x>/ui/` |
| Conectar duas features | `composicion/` |
| Usar uma capacidade do dispositivo | `platform/` |
| Algo visual sem palavras do negócio, usado por duas features | `shared/ui/` |

Os limites exatos estão nas [regras](./reglas) e um caso completo, nos [exemplos](./ejemplos).
