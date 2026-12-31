---
fuente: aadf3982105cd08daf58cc16310dbcd59a1cb69b
---

# Introdução

Esta página explica a arquitetura do zero, em quatro passos: o problema, a ideia, como o projeto é organizado e como as partes se conectam. Não é preciso conhecer nenhum framework.

## 1. O problema

Muitos projetos são organizados por tipo de arquivo: as telas em uma pasta, os serviços em outra e o estado em outra. Para adicionar um cupom de desconto a uma loja é preciso mexer nas três, e nada indica o que mais usa esses mesmos arquivos.

```mermaid
flowchart TB
  subgraph telas
    P1[carrito]
    P2[catálogo]
  end
  subgraph serviços
    S1[carrito]
    S2[catálogo]
  end
  subgraph estado
    E1[carrito]
    E2[catálogo]
  end
  P1 --> E1 --> S1
  P2 --> E2 --> S2
  P1 -.-> S2
  E2 -.-> E1
```

As linhas pontilhadas são atalhos que ninguém proíbe. Com o tempo são tantos que uma mudança no catálogo quebra o carrinho.

## 2. A ideia

Organizar primeiro pelo **que o usuário faz** e só depois por tipo de arquivo. Cada assunto é uma **feature**: uma pasta com as suas telas, as suas regras, o seu estado e os seus dados.

| Aplicação | Features possíveis |
|---|---|
| Loja | `catalogo`, `carrito`, `pagos` |
| Consultas médicas | `agenda`, `reservas`, `historia-clinica` |
| Tarefas em equipe | `tareas`, `comentarios`, `notificaciones` |

Para saber se algo é uma feature à parte, pergunte se muda por motivos próprios. As regras de cobrança mudam sem que o catálogo mude: são duas features.

## 3. Como o projeto é organizado

```text
src/
  app/                      # inicia a aplicação e define as rotas
    rutas/
  composicion/              # conecta as features entre si
    dependencias/
    flujos/
  features/
    carrito/
      index.ts              # a API pública: a única coisa importada de fora
      ui/                   # telas e componentes
        pantallas/
        componentes/
      aplicacion/           # os passos de cada ação e as suas portas
        casos-de-uso/
        puertos.ts
      dominio/              # as regras do negócio
      infraestructura/      # fala com o servidor ou o dispositivo
        api/
    catalogo/
  platform/                 # capacidades técnicas: rede, armazenamento, câmera
  shared/                   # o visual e o genérico, sem palavras do negócio
```

Não se criam pastas vazias: cada uma aparece quando tem o seu primeiro arquivo.

Dentro de cada feature se aplica Clean Architecture: as dependências vão em direção a `dominio/`, e por isso cada pasta pode ser testada sozinha. `infraestructura/` é de uma única feature; `platform/` é usada por todas.

| Parte | Responde à pergunta | Exemplo |
|---|---|---|
| `app/` | O que se abre e em qual endereço? | O endereço `/carrito` mostra o carrinho |
| `composicion/` | Quem dá a cada feature o que ela pede? | O carrinho pede o estoque e o catálogo o fornece |
| `features/` | O que o usuário pode fazer? | Adicionar um produto ao carrinho |
| `platform/` | Como se usa o dispositivo ou a rede? | Salvar um texto no dispositivo |
| `shared/` | O que serve igual em qualquer tela? | Um botão |

```mermaid
flowchart TB
  app[app] --> comp[composicion]
  app --> feats
  comp --> feats
  subgraph feats[features]
    carrito
    catalogo
  end
  comp --> base
  feats --> base[platform y shared]
```

As setas mostram quem importa quem, e sempre vão para baixo. Entre duas features não há nenhuma.

## 4. Como duas features colaboram

O carrinho não pode vender mais unidades do que há, e esse dado é do catálogo. O carrinho não o importa: declara o que precisa em uma **porta**, uma interface, e a composição o fornece.

```mermaid
flowchart LR
  carrito -- "declara: stockDe(id)" --> contrato([porta])
  comp[composicion] -- cumpre --> contrato
  comp -- "usa a API pública" --> catalogo
```

Se o catálogo muda por dentro, o carrinho não percebe. Só a composição é revisada.

## Quando vale a pena

Quando a aplicação tem vários assuntos que mudam separadamente, ou mais de uma pessoa ou agente trabalha nela. Em uma aplicação de uma ou duas telas que não vai crescer, as portas e a composição custam mais do que entregam.

Continue em [as camadas](./capas), que explica cada parte com o seu código. A skill para assistentes e a verificação de fronteiras estão em [Começar](./empezar).
