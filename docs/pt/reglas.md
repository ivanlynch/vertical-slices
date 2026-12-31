---
fuente: 447d842eefb1fa1e9efaab03c76b62791af558f0
---
# Regras da arquitetura vertical slices

## Conceitos

**Feature.** Módulo dono de algo que o usuário faz, com um motivo próprio para mudar. Reúne telas, casos de uso, regras e acesso a dados desse assunto, nas camadas `ui/`, `aplicacion/`, `dominio/` e `infraestructura/`. Se for apagada, a única coisa que quebra é o que importava o seu `index.ts`, e isso está sempre na composição ou nas rotas.

**Domínio.** Os tipos do negócio e as regras, como funções puras. Não importa nada de fora de `dominio/`.

**Aplicação.** Os casos de uso, o estado e as portas. Um caso de uso coordena: pede o que falta, deixa o domínio decidir e salva. Recebe a infraestrutura como parâmetro, e assim é testado com uma falsa.

**Infraestrutura.** Cumpre as portas da sua feature: fala com o backend ou com `platform/` e traduz nomes, formatos e erros. Diferente de `platform/`, é de uma única feature.

**Platform.** Capacidade técnica do dispositivo ou do ambiente: ler o GPS, escanear um código, abrir um app de mapas, fazer uma requisição. Sabe o *como*, nunca o *para quê*. Muda quando muda uma biblioteca ou uma permissão do sistema operacional.

**Shared/ui.** Componentes visuais com o mesmo significado em qualquer tela: botão, input, texto com tema. Não faz fetch, não navega, não tem textos de negócio.

**Shared/estado.** Store mínimo com `leer`, `escribir` e `suscribir`. Existe quando alguma feature compartilha estado entre telas; cada feature cria o seu próprio store com ele.

**Composição.** O único lugar que conhece todas as features. Conecta o que uma feature precisa com o que outra oferece ou com `platform/`, e resolve a navegação entre features.

**Contrato (porta).** Interface que uma feature declara em `aplicacion/`, nos seus próprios termos, para o que precisa de fora. Quem o define é o consumidor, não o fornecedor. O dos seus dados é cumprido por `infraestructura/`; o que depende de outra feature ou do dispositivo é cumprido pela composição.

**Fluxo.** Coordenação entre duas ou mais features que não pertence a nenhuma. Fica em `composicion/flujos/` e se lê de cima para baixo.

## Onde vai cada coisa

| O quê | Onde | Onde não |
|---|---|---|
| Tela | `features/<dueña>/ui/`; a rota apenas a importa e passa as dependências para ela | `app/` com lógica, `shared/` |
| Regra de negócio | `features/<dueña>/dominio/`, pura | Componentes de UI; copiada em outra feature |
| Validação de formulário | `ui/` da feature | `aplicacion/`, a não ser que também precise ser cumprida fora do formulário |
| Validação final | O caso de uso em `aplicacion/` sempre a aplica; a UI pode antecipá-la | Só na UI |
| Componente reutilizável | Na feature se tiver negócio; em `shared/ui` se puder ser descrito sem palavras do negócio e for usado por duas features | `shared/ui` com props como `esCancelacion` ou `estadoPedido` |
| Integração com o dispositivo | `platform/<capacidad>/` | Chamadas ao SO a partir de telas |
| Serviço próprio de uma feature | `features/<x>/infraestructura/` | Chamadas soltas em telas |
| Tipo de um conceito de negócio | Na feature dona; entre features trafegam ids primitivos | `shared/` |

## Dependências permitidas

| De | Pode importar | Não pode importar |
|---|---|---|
| `app/` (rotas) | `composicion/`; `index.ts` de features, `platform/*` e `shared/*` | Internos de qualquer módulo |
| `composicion/` | `index.ts` de features, `platform/*` e `shared/*` | `app/`, internos de qualquer módulo |
| `features/x` | Seus próprios arquivos, apenas em `index.ts`, `ui/`, `aplicacion/`, `dominio/` e `infraestructura/`; `index.ts` de `platform/*` e `shared/*`; os pacotes de `PERMITIDOS` e, apenas a partir de `ui/`, os de `FRAMEWORK_UI` | Qualquer coisa de outra feature, incluindo tipos; `app/`; `composicion/`; outros pacotes externos |
| `platform/x` | Seus próprios arquivos e os pacotes que ela envolve | Features, `shared/`, `app/`, `composicion/` |
| `shared/x` | Outros módulos de `shared/`; os pacotes de `PERMITIDOS` e, apenas a partir de `shared/ui`, os de `FRAMEWORK_UI` | Todo o resto |
| `ui/` de uma feature | `aplicacion/`, `dominio/`, `shared/*` | `infraestructura/`, `platform/*` |
| `aplicacion/` | `dominio/`, `shared/*`, suas portas | `ui/`, `infraestructura/`, `platform/*`, `shared/ui`, o framework de interface |
| `dominio/` | Arquivos do seu próprio `dominio/` | Todo o resto, incluindo os pacotes |
| `infraestructura/` | `dominio/`, `platform/*`; de `aplicacion/`, apenas tipos | `ui/`, `shared/ui`, o framework de interface |
| `index.ts` de uma feature | As quatro camadas | Outras features |

O pacote que navega vai em `platform/`; as features navegam por contrato. `composicion/` também não importa `app/`, porque são as rotas que a importam.

As dependências vão em direção a `dominio/`. `aplicacion/` não importa `infraestructura/`: declara uma porta e a recebe como parâmetro. Quem junta as duas é o `index.ts` da feature, e assim a infraestrutura não sai da feature nem a composição a conhece. Custa uma interface e uma linha de ligação por feature, e em troca cada camada é testada sozinha: `dominio/` sem simular nada, `aplicacion/` com uma infraestrutura falsa, `infraestructura/` contra um servidor simulado e `ui/` com casos de uso falsos.

Para que esses testes rodem sem resolver o alias, `aplicacion/` e `dominio/` importam valores apenas com caminhos relativos da sua feature. De `shared/` usam tipos com `import type`, e o que precisarem em execução, como o store, é passado pelo `index.ts`.

O grafo é acíclico por construção: nenhuma seta sobe e nenhuma vai para o lado, exceto entre módulos de `shared/`, onde os ciclos são cuidados na revisão. Uma mudança em uma feature só pode quebrar essa feature e a linha da composição que a conecta.

## API pública

O `index.ts` de uma feature exporta apenas quatro tipos de coisas: telas ou componentes de entrada para as rotas; comandos ou consultas somente leitura de que outro módulo precisa (por exemplo, `observarContextoJornada`); os contratos que a composição deve cumprir; e os tipos dessas assinaturas.

Se uma tela só é baixada quando a sua rota é aberta, o `index.ts` não a reexporta: exporta uma função que a carrega, e a rota chama essa função.

```ts
export const cargarListaTurnos = () => import('./ui/pantallas/ListaTurnos').then((m) => m.ListaTurnos);
```

O motivo é que a composição importa o mesmo `index.ts` e, com a tela reexportada, o código ou os estilos dela podem entrar no download inicial.

São sempre privados os stores, os repositórios, os DTOs, os mappers, os componentes internos e os casos de uso de que ninguém de fora precisa. Se outro módulo precisa de algo privado, a discussão é se isso entra na API, não como pular a porta.

## Estado, erros e sessão

**Estado.** Cada dado tem uma única feature dona e só ela o escreve. Em um caso de uso com `await`, o store é lido depois da espera: se for lido antes, a escrita sobrescreve qualquer mudança que tenha acontecido no meio. Se o dado depende de um id, o store guarda um dado por id, por exemplo `crearStore<Record<string, Mesa>>({})`, e cada carga olha e escreve apenas a entrada do seu id, porque a resposta de um id anterior pode chegar por último. Toda vez que a tela é mostrada, a carga pede o dado novamente mesmo que ele já esteja carregado, e enquanto isso o anterior continua visível. Para cada dado há uma única carga a caminho. Se alguém pede para carregá-lo enquanto se espera, não sai outra requisição: quando a que está a caminho volta ou falha, o dado é pedido só mais uma vez, porque ela pode ter saído antes de uma mudança, e todos esperam essa última resposta. Se durante a espera o backend aceitou uma ação sobre esse dado e a sessão é a mesma, a resposta é descartada e o dado é pedido novamente. Um aviso do servidor é uma mudança que ele envia sem que ninguém peça. Ele é aplicado por id ao dado já carregado e, esteja o dado carregado ou não, cada carga a caminho o guarda à parte; quando a resposta chega, a carga aplica sobre ela os avisos que chegaram desde que essa requisição saiu e escreve o resultado, sem pedir de novo. Um aviso não soma nada ao contador de ações salvas explicado mais abaixo. `platform/` abre o canal, `infraestructura/` traduz a mensagem, `aplicacion/` a aplica e a composição começa a escutá-lo quando há sessão, antes de carregar o dado, e deixa de fazê-lo quando a sessão termina. `platform/` também avisa toda vez que o canal fica aberto, na primeira vez e a cada reconexão, e com esse aviso a composição carrega o dado novamente com o comando público da feature, porque os avisos enviados com o canal fechado se perdem. Se o dado pode não existir, «não carregado» e «carregado, mas não há» são dois valores diferentes no store e no que é observado, por exemplo `null` enquanto não foi carregado e `{ ruta: null }` quando foi carregado e não há nenhuma: a carga guarda também o segundo, e com ele a tela mostra que não há nada em vez do estado de carregamento. Se o caso de uso salva no backend, a regra é validada antes de salvar e o backend rejeita os duplicados, porque duas chamadas simultâneas passam pela validação. Se salvar falha, o caso de uso pede o dado novamente, porque o backend pode ter salvado a ação mesmo que a resposta se perca: se o dado recarregado já está como foi pedido, a ação termina sem erro; se não está ou a recarga também falha, lança o erro original. Se a ação cria um elemento, a tela gera o id dele, que vai na requisição, mantém esse id ao tentar de novo e só usa outro quando a ação termina bem ou a pessoa muda o que vai salvar, porque com o mesmo id essa mudança se perderia sem aviso. Se o backend já tem esse id, responde com sucesso sem criar outro, e o caso de uso procura esse id no que foi recarregado, não um elemento com o mesmo conteúdo. Se o backend não aceita um id da aplicação, avise a quem pediu a tarefa que uma nova tentativa pode duplicar o elemento. Depois que o backend aceitou, a ação não é mais rejeitada: ao store relido é aplicada uma mudança que não lança, sem validar de novo, e que preserva o que mudou enquanto se salvava. Essa mudança dá o mesmo resultado se o store já a inclui, porque uma recarga pode tê-la trazido antes: um elemento é adicionado ou substituído pelo seu id, e um total é escrito com o valor que o backend devolve, sem somar nem subtrair do valor do store. Se o dado ainda não foi carregado, não se escreve um dado parcial. Esteja o dado carregado ou não, a ação soma um a um contador de ações salvas, um por id se o dado depende de um id, e a carga o compara ao voltar para saber se a sua resposta é antiga. A exceção é um aviso sobre o mesmo elemento que chegou enquanto se salvava: a ação não escreve a sua mudança, porque não se sabe qual dos dois é mais novo, mas mesmo assim soma um ao contador de ações salvas e pede o dado novamente. Ela o detecta com um contador de avisos por id, que lê antes de salvar e compara ao voltar. Se a sessão mudou enquanto se salvava, nada é escrito e nenhum erro é mostrado.

**Erros.** As regras e os casos de uso lançam `Error` com uma mensagem para o usuário e `ui/` a mostra. `infraestructura/` traduz os erros técnicos antes que cheguem a `aplicacion/`. Se a aplicação tem mais de um idioma, `aplicacion/` e `infraestructura/` lançam o `Error` com uma chave, como `sinLugares`, em vez do texto. `ui/` guarda a chave e a traduz ao renderizar, com o mecanismo de idiomas do projeto, para que o aviso mude se o usuário mudar de idioma. `mostrarError`, em `app/`, faz o mesmo com os erros dos fluxos e da sessão.

**Sessão.** A composição passa o token para `platform/red`. `platform/red` avisa quando o servidor rejeita uma requisição que levava o token atual, e a composição conecta esse aviso com o comando da feature de sessão que a encerra. Não conta uma requisição sem token, como um login com a senha errada, nem uma com um token anterior. Nenhuma outra feature importa a de sessão para poder pedir dados. Cada feature com dados do usuário exporta um comando que esvazia o seu store e esquece a carga a caminho, para que a sessão seguinte faça a sua própria, e a composição chama todos esses comandos quando a sessão termina. Uma carga pedida em uma sessão anterior é descartada: nem a resposta dela é guardada nem o seu erro é mostrado. Os stores e o token de `platform/red` são de um único usuário; por isso, se a aplicação também é renderizada em um servidor, lá a sessão não é conectada nem são carregados dados do usuário. O servidor renderiza o estado de carregamento e os dados são pedidos no dispositivo, quando a tela é mostrada. `app/` observa se há sessão enquanto a aplicação está aberta, não só na inicialização. Quando a sessão termina, fecha as telas com dados do usuário e mostra a de login; quando começa, mostra as do usuário. Uma mudança de token com a sessão aberta não muda de tela.

## `shared/` sem dono

`shared/` não acumula código sem dono se estas condições forem cumpridas: não há pastas genéricas; algo só sobe quando é usado por duas features com o mesmo significado e pode ser descrito sem palavras do negócio; e volta para a sua feature quando começa a ter ramificações por tipo de tela ou de entidade.

## Quando dividir uma feature

Uma feature é dividida quando o seu `aplicacion/` tem subdomínios que mudam separadamente e com donos diferentes. O sinal é que duas pessoas ou equipes mexem no mesmo módulo por motivos que nunca coincidem. Antes disso, divida `aplicacion/` por subdomínio (`model/pedidos/`, `model/entrega/`) em vez de por camada.

## Outras linguagens

Em um projeto que não está em JavaScript nem TypeScript, valem as mesmas regras. A API pública de cada módulo é o que ele declara público com o mecanismo da linguagem, em vez de um `index.ts`. Se importar um arquivo de um módulo executa antes o arquivo que representa a sua pasta, esse arquivo fica vazio e a API pública vai em outro, por exemplo `api`, que é a única coisa que se importa de fora; caso contrário, o teste das regras carrega também a tela e o framework dela.

Se a linguagem publica pastas inteiras e a API não pode reexportar um tipo de outra pasta, os contratos e os tipos das assinaturas públicas vão em `aplicacion/contrato/`, ou em `ui/contrato/` se usam o framework de interface. O módulo publica apenas essas pastas e a da API, para que os casos de uso e as regras continuem privados.

Como as fronteiras são controladas depende da linguagem. Se ela permite usar código de outra pasta sem importá-lo e tem módulos de compilação, `composicion/` e cada feature, `platform/<x>` e `shared/<x>` são módulos de compilação próprios, e cada um declara apenas as dependências que a tabela de "Dependências permitidas" permite. Nos demais casos, as fronteiras são controladas por uma verificação de fronteiras própria com essa mesma tabela. Se a linguagem permite usar código sem importá-lo, a verificação de fronteiras própria procura, além dos imports, os nomes definidos pelos outros módulos e pelas outras camadas. Os módulos de compilação controlam apenas o que é declarado como dependência. Eles não separam `ui/`, `aplicacion/` e `infraestructura/` dentro de uma feature nem, se a linguagem permite importá-las sem declará-las, controlam as bibliotecas do sistema, como a de localização ou a de interface: as duas coisas são revisadas à mão ou com uma verificação de fronteiras própria, com essa mesma tabela.

Se criar um valor exige o construtor do seu tipo, `infraestructura/` pode importar os tipos de dados de `aplicacion/` e construí-los, mas não pode usar as suas regras nem os seus casos de uso. De `aplicacion/`, a verificação de fronteiras própria aceita em `infraestructura/` apenas o import desses tipos.

Se a linguagem importa pastas inteiras e não admite ciclos entre elas, cada camada é uma pasta: `dominio/` não importa nada da feature, `aplicacion/` importa `dominio/`, e `infraestructura/` importa as duas.

`check-boundaries.mjs` não é instalado. Para confirmar que o controle funciona, adicione um uso proibido, sem importá-lo se a linguagem permitir, verifique que ele falha e remova-o. Se as bibliotecas do sistema são importadas sem serem declaradas, repita o teste com uma, por exemplo a de localização na `ui/` de uma feature: se não falhar, revise-as à mão. Onde os passos dizem `package.json` e `npm run`, valem o arquivo de dependências e os comandos de compilar e testar do projeto. O store de `shared/estado`, se for necessário, é escrito na linguagem do projeto. Um ouvinte precisa poder deixar de observar durante uma notificação: os demais recebem essa notificação do mesmo jeito e quem saiu não recebe mais nenhuma.

Se a linguagem usa mais de uma thread, os casos de uso e tudo o que lê ou escreve um store rodam na thread da interface. Em outra thread vai apenas a espera que bloqueia (rede, disco), em `infraestructura/` ou `platform/`, e o resultado dela volta para a thread da interface. Se a linguagem não o devolve por conta própria, quem faz isso é uma função de `platform/`, por exemplo `correrEnSegundoPlano(tarea)`, que pode usar a do framework de interface: `infraestructura/` passa a espera para ela e recebe o resultado já nessa thread. Se um store é escrito a partir de outra thread, duas escritas ao mesmo tempo podem perder uma mudança, e o store, que notifica na thread que escreve, faz com que a tela seja desenhada fora da thread dela.
