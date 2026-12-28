---
fuente: 3cafc7466af6c531572a9ec5eafa3c550678c5d7
---
# Introdução

Em um projeto organizado por tipo de arquivo, com todas as telas em uma pasta, todos os serviços em outra e todo o estado em outra, uma mudança pequena mexe em várias pastas e não dá para saber de antemão o que mais pode quebrar.

Esta arquitetura corta no sentido contrário: cada **feature** é dona de algo que o usuário faz e tem dentro dela tudo o que é necessário para isso. Ela expõe uma única API pública, que em JavaScript e TypeScript é o seu `index.ts`, e nunca importa outra feature.

## As peças

<div class="capas">
  <div class="caja"><b>app/</b>O ponto de entrada: inicialização, rotas e navegação.</div>
  <div class="flecha" aria-hidden="true">↓</div>
  <div class="caja"><b>composicion/</b>O único lugar que conhece todas as features. Conecta o que uma precisa com o que outra oferece.</div>
  <div class="flecha" aria-hidden="true">↓</div>
  <div class="fila">
    <div class="caja feature"><b>features/<wbr>reparto</b>A rota do dia e seus pedidos.</div>
    <div class="caja feature"><b>features/<wbr>seguimiento</b>A localização durante as entregas.</div>
    <div class="caja feature"><b>features/<wbr>chat-<wbr>consumidor</b>As mensagens com quem recebe.</div>
  </div>
  <div class="flecha" aria-hidden="true">↓</div>
  <div class="fila">
    <div class="caja"><b>platform/</b>Capacidades técnicas, sem negócio: localização, rede, navegação.</div>
    <div class="caja"><b>shared/</b>Componentes visuais e um store genérico, sem palavras do negócio.</div>
  </div>
</div>

Os imports só vão para baixo. Entre as features não há nenhum, nem mesmo de tipos.

## Dentro de uma feature

```text
features/reparto/
  index.ts      # a única coisa que pode ser importada de fora
  ui/           # telas e componentes próprios
  model/        # regras puras, casos de uso, estado e contratos
  data/         # backend e plataforma
```

`ui` usa `model` e `model` usa `data`. O framework de interface aparece apenas em `ui/`: as regras e os casos de uso não sabem com o que a tela é desenhada, e por isso podem ser testados sem ela. A página de [camadas](./capas) explica o que cada uma faz, com um caso de ponta a ponta.

## Como duas features colaboram

O chat só permite escrever enquanto o pedido está aberto, e esse dado é de `reparto`. Em vez de importar `reparto`, o chat declara o que precisa com suas próprias palavras:

```ts
// features/chat-consumidor/model/dependencias.ts
export interface DependenciasChat {
  pedidoAbierto(pedidoId: string): Promise<boolean>;
}
```

A composição, que conhece as duas, cumpre esse contrato com o que `reparto` torna público:

```ts
// composicion/dependencias.ts
import { cargarRuta, pedidoAbierto } from '@/features/reparto';
import type { DependenciasChat } from '@/features/chat-consumidor';

export const dependenciasChat: DependenciasChat = {
  async pedidoAbierto(pedidoId) {
    await cargarRuta();
    return pedidoAbierto(pedidoId);
  },
};
```

Se amanhã `reparto` mudar por dentro, o chat nem fica sabendo. Se for apagada, a única coisa a corrigir é a composição e a rota que a mostrava.

## Quando vale a pena

Vale a pena quando a aplicação tem vários assuntos que mudam por motivos diferentes, ou quando mais de uma pessoa ou mais de um agente trabalha nela ao mesmo tempo.

Tem um custo: cada colaboração entre features soma um contrato e uma linha na composição. Em uma aplicação de uma ou duas telas que não vai crescer, esse trabalho não se paga.

As [camadas](./capas) são explicadas uma a uma na página delas, as [regras](./reglas) dizem o porquê de cada decisão e os [exemplos](./ejemplos) mostram o código completo dessas peças.
