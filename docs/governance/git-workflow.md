# Convenções de Git

**Estado:** Aceite · **Última revisão:** 2026-12-27

## Branches

Seguimos **GitHub Flow**: a `main` está sempre estável e todo o trabalho é feito em branches curtas, criadas a partir da `main`, que voltam a entrar por pull request.

Formato do nome: `tipo/issue-descricao-curta`

```
feat/12-registar-objeto-perdido
docs/5-personas
fix/31-erro-upload-foto
```

- O `tipo` é um dos tipos de commit (ver abaixo).
- Todo o trabalho tem issue antes de começar. Só uma correção de uma linha (uma gralha, um link) pode não ter, e então omite-se o número: `fix/link-readme`.
- A branch é apagada depois do merge; o repositório fá-lo sozinho.

## Mensagens de commit

Usamos [Conventional Commits](https://www.conventionalcommits.org/), em inglês (como no histórico atual):

```
tipo: descrição curta no imperativo
```

| Tipo | Quando usar |
|---|---|
| `feat` | Nova funcionalidade |
| `fix` | Correção de erro |
| `docs` | Só documentação |
| `refactor` | Alteração de código sem mudar comportamento |
| `test` | Adicionar ou corrigir testes |
| `chore` | Configuração, dependências, CI, outras tarefas |

A label da issue indica o tipo de trabalho e o tipo de commit indica o tipo de alteração. Normalmente correspondem assim: `story` → `feat`, `bug` → `fix`, `task` → `docs`, `chore`, `refactor` ou `test`.

Exemplos:

```
feat: add lost item registration form
docs: add student persona
fix: reject photos larger than 5 MB
```

- Descrição em minúsculas, sem ponto final, até ~72 caracteres.
- Como fazemos merge commit (ver abaixo), os commits da branch ficam no histórico da `main`, por isso também seguem este formato. O título do PR segue-o igualmente.

## Pull requests

Todas as alterações entram na `main` por pull request.

| Regra | Acordo |
|---|---|
| Aprovações necessárias | 1 |
| Quem revê | O revisor fixo do autor ([Equipa](team.md#revisores)), pedido ao abrir o PR. Sem resposta em 24 horas, qualquer outro membro exceto o autor |
| Testes obrigatórios a passar | Código: CI verde (quando existir). Só documentação: nenhum |
| Quem faz merge | O autor, depois de aprovado |
| Tipo de merge (merge / squash / rebase) | Merge commit: o histórico mostra cada commit e o PR de onde veio. O repositório só aceita este tipo |

O PR deve ter:

- **Título** no formato Conventional Commits (passa a ser a mensagem do commit na `main`).
- **Descrição** curta: o que mudou e porquê. O GitHub preenche-a com o [template](../../.github/pull_request_template.md).
- **Issue ligada** com `Closes #12`, ou `Refs #12` quando o PR só faz parte da issue. É isto que faz o GitHub Project mover o cartão no board e fechar a issue automaticamente depois do merge.

PRs pequenos, um tema por PR. São mais rápidos de rever e geram menos conflitos.

As issues seguem o mesmo estilo: poucas linhas, escritas para quem as vai fazer. Os pontos, a prioridade, o sprint, as datas e as dependências ficam nos campos do Project (Estimate, Priority, Iteration, Start date e Target date, e a relação *Blocked by*) e não se repetem no texto. O texto diz o que é preciso, quando está pronto, o épico e a fatia e, se ajudar, onde se faz no código (**Onde**) e como se avança sem esperar por outras issues (**Sem esperar**). Ao fechar, o resultado fica num comentário com os PRs; o texto não se reescreve, para os critérios continuarem à vista. Há templates para histórias, tarefas e bugs em [.github/ISSUE_TEMPLATE](../../.github/ISSUE_TEMPLATE/).

## Revisão

- Rever no prazo de **24 horas** (em dias úteis). Se não for possível, avisar no PR ou no canal da equipa.
- O que verificar:
  - Faz o que a issue pede e cumpre a [Definition of Done](definition-of-done.md).
  - É coerente com o resto da documentação e com as decisões já tomadas (ADRs).
  - Código: é legível, tem testes e não introduz problemas de segurança óbvios.
- Quem aprova escreve na aprovação o que verificou. Por exemplo: "Corri os testes e abri o dashboard" ou "Li o contrato e comparei com o código". Só "Aprovado" ou "LGTM" não chega, porque não diz o que ficou por ver.
- Comentários bloqueantes pedem alterações. Sugestões opcionais começam por `nit:`.
- Quem abriu a conversa é quem a marca como resolvida.
- Correções triviais (gralhas, links, formatação) podem ser aprovadas sem discussão. Basta uma frase, como "Li o texto e abri os links".

## Proteção da `main`

Num repositório privado, o plano gratuito do GitHub não permite regras de proteção de branches. Por isso, estas regras são um acordo da equipa, verificado na revisão de cada PR:

- Todas as alterações entram por pull request, nunca por push direto para a `main`.
- Cada PR tem 1 aprovação de outro membro antes do merge, com o que essa pessoa verificou.
- Não se faz force push para a `main`.
- Um PR de código só entra com o CI verde.
- A branch é apagada depois do merge.

Desde 2026-12-01, as definições do repositório só permitem merge commits e apagam a branch depois do merge.
