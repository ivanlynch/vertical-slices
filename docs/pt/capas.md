---
fuente: 964b4d290852d255de9daa142f768ec3690ac8de
---
# As camadas

A arquitetura tem dois cortes. O primeiro separa os **módulos**: a entrada, a composição, as features, a platform e o que é compartilhado. O segundo separa, dentro de cada feature, a **tela**, as **regras** e os **dados**. Nos dois vale o mesmo: uma camada conhece a que está abaixo dela e nunca a que está acima.

O que se ganha é poder responder, antes de mexer em qualquer coisa, o que pode quebrar. Esta página explica o que cada camada faz, o que não faz e como se percebe quando algo ficou na camada errada. Os limites exatos estão nas [regras](./reglas) e o código inteiro, nos [exemplos](./ejemplos).

## Uma ação, de ponta a ponta

Quem entrega toca em «Iniciar rota». É isto que acontece:

1. **`ui/`** desativa o botão e chama `iniciarRuta(deps)`. Não pergunta se pode: isso não é com ela.
2. **`model/`** precisa saber se a localização está ativa. Não sabe ler o GPS, então chama `deps.ubicacionDisponible()`, uma função do seu contrato.
3. **`composicion/`** já tinha conectado essa função a **`platform/ubicacion`**, que pede a permissão e responde sim ou não.
4. **`model/`** lê a rota do store e a passa para a regra `iniciarRuta`. Se a rota não tem pedidos ou a localização está desligada, a regra lança o motivo e nada mais é executado.
5. **`data/`** avisa o backend com `guardarInicio(rutaId)`. Se o servidor responde que ela já estava iniciada, traduz esse código para uma mensagem que se entende.
6. **`model/`** escreve no store que a rota está ativa e qual é o pedido em andamento.
7. **`ui/`** estava observando a rota, então se redesenha: o botão passa a dizer «Rota iniciada».
8. **`composicion/flujos/`** também a observava e inicia o acompanhamento da localização. Nem `reparto` sabe que o acompanhamento existe, nem o acompanhamento sabe quem o iniciou.

Se algo falha nos passos 2 a 5, o erro sobe até `ui/`, que mostra a mensagem dele e volta a ativar o botão. Se o que falha é salvar, antes `model/` pede a rota novamente, porque o backend pode tê-la iniciado mesmo assim. O erro só é descartado se a sessão mudou ou se a rota recarregada já está iniciada.

## Dentro de uma feature

### `ui/`: o que se vê e se toca

Desenha o que `model/` lhe conta e o avisa do que o usuário fez. É a única camada que conhece o framework de interface.

Guarda o estado que morre com a tela: o texto pela metade, a aba escolhida, se o botão está esperando uma resposta. Se outra tela precisa desse dado, ele já não é da tela e passa para `model/`.

Esta versão funciona no primeiro dia e mistura três camadas:

```ts
// ✗ features/reparto/ui/ListaPedidos.ts
iniciar.onclick = async () => {
  if (ruta.pedidos.length === 0) return;                    // uma regra, escondida em um botão
  await fetch(`/routes/${ruta.id}/start`, { method: 'POST' }); // o backend, na tela
  location.href = `/pedido/${ruta.pedidos[0].id}`;          // o endereço de outra tela
};
```

No dia em que houver outro lugar de onde iniciar a rota, a regra é copiada ou esquecida. Com cada coisa na sua camada, a tela apenas pede e mostra:

```ts
// ✓ features/reparto/ui/ListaPedidos.ts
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
```

### `model/`: o que a aplicação decide

É a parte que continuaria sendo verdadeira se amanhã a tela e o servidor mudassem. Dentro há quatro coisas diferentes:

| Arquivo | O que tem | Exemplo |
|---|---|---|
| `reglas.ts` | Decisões, como funções puras: recebem dados e devolvem um resultado ou lançam o motivo | Não se inicia uma rota sem pedidos |
| `reparto.ts` | Casos de uso: a ordem em que se pergunta, se valida, se salva e se avisa | `iniciarRuta`, `cargarRuta` |
| `reparto.ts` | O store, que é privado, e as funções para observá-lo | `observarRuta` |
| `dependencias.ts` | O contrato: o que a feature precisa e não consegue fazer sozinha | `ubicacionDisponible()` |

A diferença entre uma regra e um caso de uso é que a regra não espera nada. Não há rede, nem GPS, nem relógio: se precisa de um dado de fora, recebe-o já resolvido. Por isso é testada com duas linhas e sem simular nada:

```ts
test('não inicia a rota sem localização', () => {
  assert.throws(() => iniciarRuta(ruta, false), /localização/);
});
```

O caso de uso não decide, coordena. Seu valor está na ordem: primeiro espera o que precisa, depois lê o store, valida, salva e só então escreve. Ler o store antes de esperar parece a mesma coisa, mas usa uma rota que pode ter mudado no meio.

### `data/`: o idioma dos outros

Traduz entre o mundo de fora e o da feature. O backend manda `route_id`, `STARTED` e `stops`; a feature fala de `id`, `activa` e `pedidos`. A tradução acontece aqui, uma única vez:

```ts
// features/reparto/data/rutas.ts
return {
  id: dto.route_id,
  activa: dto.status === 'STARTED',
  pedidos: dto.stops.map((parada) => ({ id: parada.order_id, direccion: parada.address })),
  pedidoEnCursoId: dto.current_order_id,
};
```

Se o backend troca `stops` por `deliveries`, corrige-se essa linha. Sem esta camada, a mudança aparece em cada tela que usava `stops`.

Também traduz os erros. Um 409 não diz nada a quem entrega; «A rota já foi iniciada», sim. E não toma decisões: se um dado vem estranho, ela o converte ou falha, mas não resolve o que fazer com ele.

## Entre módulos

### `app/`: a tomada

É o que inicia a aplicação. Tem uma rota por tela, e cada rota faz uma única coisa: junta a tela com as suas dependências.

```ts
// app/pedido.ts
export const abrirRutaPedido = (raiz: HTMLElement, datos: { id: string }) =>
  DetallePedido(raiz, { pedidoId: datos.id, deps: dependenciasReparto });
```

Também inicia, uma única vez, o que vive mais que uma tela: a sessão e os fluxos. Se uma rota tem um `if` do negócio ou pede dados, esse código é de uma feature.

### `composicion/`: o único que conhece todos

Tem três trabalhos. **Cumpre contratos**: o chat pede `pedidoAbierto(pedidoId)` e a composição lhe dá a função de `reparto`. **Coordena fluxos**: quando a rota é ativada, inicia o acompanhamento. **Distribui a sessão**: passa o token para a rede, carrega na entrada o que os fluxos observam e pede a cada feature que se esvazie quando a sessão termina.

Aqui se decide quem fala com quem, nunca o que é permitido:

```ts
// ✗ a composição decide uma regra de reparto
pedidoAbierto: async (id) => {
  const ruta = await obtenerRuta();
  return ruta.activa && ruta.pedidoEnCursoId === id && !ruta.pausada;
},

// ✓ a regra fica em reparto e a composição apenas conecta
pedidoAbierto: async (id) => {
  await cargarRuta();
  return pedidoAbierto(id);
},
```

É normal que este módulo mude com frequência e que seja chato de ler. Se ficar interessante, tem algo que não é dele.

### `platform/`: como se faz

Encapsula o que o dispositivo ou o ambiente oferece: o GPS, a rede, a câmera, a navegação. Sabe *como* se faz, nunca *para quê*. Percebe-se nos nomes:

```ts
// ✗ sabe para que a posição é usada
export function enviarUbicacionDelPedido(pedidoId: string): Promise<void>;

// ✓ serve para qualquer aplicação
export function observarPosicion(alCambiar: (posicion: Posicion) => void): () => void;
```

A prova é imaginar o arquivo em uma aplicação de outro ramo. Se fosse preciso mudar algo nele, ele tem negócio dentro.

Costuma ser confundida com `data/`, porque as duas olham para fora. `platform/red` sabe fazer uma requisição e adicionar o token a ela; `data/rutas.ts` sabe que a rota de hoje é pedida em `/routes/today` e o que significa cada campo. Trocar de biblioteca de rede mexe na primeira. Trocar de backend mexe na segunda.

### `shared/`: o que não é de ninguém

Tem duas coisas: componentes visuais sem negócio e um store genérico. Um `Boton` com `variante="peligro"` vai aqui. Um `Boton` com `esCancelacion`, não: cancelar um pedido é de uma feature, mesmo que o botão seja vermelho.

É a camada mais fácil de estragar, porque sempre parece um bom lugar para algo que é usado duas vezes. Antes de subir um componente, convém perguntar se os dois usos vão mudar pelo mesmo motivo. Se não, são dois componentes que hoje se parecem.

## Onde vive cada estado

| O dado | Onde vive | Por quê |
|---|---|---|
| O texto de uma mensagem não enviada | `ui/` | Morre com a tela |
| A rota do dia | Store em `model/` de `reparto` | Várias telas a usam e tem uma única dona |
| Se o chat pode enviar | Em nenhum lugar do chat | É de `reparto`: o chat pede por contrato, não guarda uma cópia |
| O token | `platform/red`, colocado pela composição | Todas as requisições precisam dele e nenhuma feature |

Se a aplicação é renderizada apenas no servidor, os dados do usuário e o token não vivem nesses lugares, como explicam as [regras](./reglas#estado-erros-e-sessao).

## Sinais de que algo está na camada errada

| O que você percebe | O que aconteceu | Para onde vai |
|---|---|---|
| Para testar uma regra é preciso simular a rede ou montar a tela | A regra está dentro de `ui/` ou misturada em um caso de uso | `model/reglas.ts` |
| O backend renomeia um campo e uma tela quebra | O dado chegou até a tela sem ser traduzido | `data/` |
| A mesma condição aparece em duas telas | É uma regra sem lugar próprio | `model/reglas.ts` |
| Uma função de `platform/` recebe um `pedidoId` | A capacidade aprendeu negócio | `data/` da feature |
| Um componente de `shared/ui` ganha uma opção para cada tela que o usa | Não era compartilhado | De volta para cada feature |
| A composição calcula algo | Há uma regra fora da sua feature | `model/` da feature dona |
| Duas features pedem coisas uma à outra nos dois sentidos | Pode ser que sejam uma só | Uni-las ou mover o conceito para uma |

## Quantas camadas são necessárias

As que tiverem algo dentro. Uma feature que só mostra texto é `index.ts` e `ui/`. Uma que não compartilha estado entre telas não tem store. Criar as três pastas por via das dúvidas soma arquivos que só passam dados de uma mão para a outra.

A ordem importa mais que a quantidade: convém começar pela regra e seu teste, porque isso obriga a dizer o que a feature decide antes de pensar em como ela se parece.
