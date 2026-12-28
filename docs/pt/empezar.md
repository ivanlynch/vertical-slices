---
fuente: f7d691883eecfeb01dc11eb44afa2ead2d33a66f
---
# Começar

Há duas maneiras de aplicar a arquitetura: pedir a um assistente de programação ou segui-la à mão. Nos dois casos, as regras e a verificação de fronteiras são as mesmas.

## Com um assistente

A skill `aplicar-vertical-slices` funciona nos assistentes que leem o formato [Agent Skills](https://agentskills.io):

```bash
npx skills add ivanlynch/vertical-slices
```

Depois, basta pedir a tarefa, por exemplo «crie a feature de favoritos com vertical slices». Se o projeto ainda não usa a arquitetura, o assistente pergunta antes de adotá-la.

## À mão

1. Crie a primeira feature com os modelos de [Exemplos](./ejemplos), na ordem em que aparecem.
2. Conecte-a em `composicion/` e mostre-a a partir de `app/`.
3. Instale a verificação de fronteiras.

Uma pasta só é criada quando há um arquivo para ela.

## A verificação de fronteiras

É um script sem dependências para projetos em JavaScript ou TypeScript, que também verifica os arquivos de componentes com outra extensão. Copie [`check-boundaries.mjs`](https://github.com/ivanlynch/vertical-slices/blob/main/skills/aplicar-vertical-slices/assets/check-boundaries.mjs) para a pasta `scripts/` do seu projeto e adicione-o ao `package.json`:

```json
{
  "scripts": {
    "check:boundaries": "node scripts/check-boundaries.mjs"
  }
}
```

No início do script há duas listas para preencher. `FRAMEWORK_UI` contém o que as telas importam do seu framework de interface, que só pode ser importado a partir de `ui/` e `shared/ui`. `PERMITIDOS` contém os demais pacotes que você aceita nas features e em `shared/`. Qualquer outro pacote é encapsulado em `platform/`.

O script espera que o alias `@/` aponte para `src/`. Para confirmar que ele controla de verdade, adicione um import proibido, verifique que ele falha e remova o import.

## Em um projeto que já existe

Não é preciso reescrevê-lo. O que é novo nasce com estas regras e o que é antigo é movido para a sua feature quando uma tarefa muda as regras dele. Enquanto isso, a verificação de fronteiras não falha por causa do código que continua fora da estrutura: se uma feature o usa, ela o mostra como aviso, e essa lista é o que falta migrar.
