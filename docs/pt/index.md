---
fuente: 9667d756288963db49d4d20b852fd6d54ccc6401
layout: home
hero:
  name: Vertical slices
  text: Uma arquitetura organizada pelo que o usuário faz
  tagline: Cada feature tem tudo o que é seu e não conhece as outras. Serve para aplicações web, móveis ou desktop, com qualquer framework.
  actions:
    - theme: brand
      text: Conhecer a arquitetura
      link: /pt/introduccion
    - theme: alt
      text: Usar em um projeto
      link: /pt/empezar
features:
  - title: Uma mudança, um lugar
    details: As telas, as regras, o estado e os dados de um assunto ficam juntos. Mudá-lo não obriga a percorrer o projeto.
  - title: Features que não se conhecem
    details: O que uma feature precisa de outra ela pede por uma porta, e um único lugar, a composição, faz a conexão.
  - title: Regras que são verificadas
    details: Um script sem dependências falha quando um import cruza uma fronteira, na sua máquina e na integração contínua.
---

## O problema

Em muitos projetos o código é organizado por tipo de arquivo: as telas em uma pasta, os serviços em outra e o estado em outra. Adicionar um cupom de desconto obriga a mexer nas três, e antes de mudar algo é difícil saber o que mais pode quebrar.

Aqui ele é organizado pelo que o usuário faz. Em uma loja, tudo do carrinho está em `features/carrito`, tudo do catálogo em `features/catalogo`, e nenhuma importa a outra.

## O que a skill faz

`aplicar-vertical-slices` ensina esta arquitetura ao seu assistente de programação, para que ele a aplique quando você pede uma tarefa no seu projeto. Com ela, o assistente:

- **Cria uma feature completa**: as regras com os seus testes, as portas, a infraestrutura, os casos de uso, as telas e a conexão com o resto.
- **Conecta duas features sem acoplá-las**: uma declara o que precisa e a composição o cumpre com o que a outra oferece.
- **Decide onde vai cada arquivo**, incluindo as capacidades do dispositivo e o que é compartilhado.
- **Instala a verificação de fronteiras**, roda antes e depois da tarefa e avisa o que falta migrar.

Se o seu projeto usa outra estrutura, ele pergunta antes de adotar esta, e não reescreve o projeto: o novo nasce com estas regras e o antigo é movido quando uma tarefa muda as suas regras.

## Como pedir

```bash
npx skills add ivanlynch/vertical-slices
```

Depois basta pedir a tarefa, por exemplo «crie a feature de favoritos com vertical slices». A página [Começar](./empezar) também explica como aplicá-la à mão.
