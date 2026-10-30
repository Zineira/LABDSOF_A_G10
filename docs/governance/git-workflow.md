# Convenções de Git

**Estado:** Por definir pela equipa · **Última revisão:**

## Branches

Seguimos **GitHub Flow**: a `main` está sempre estável e todo o trabalho é feito em branches curtas, criadas a partir da `main`, que voltam a entrar por pull request.

Formato do nome: `tipo/issue-descricao-curta`

```
feat/12-registar-objeto-perdido
docs/5-personas
fix/31-erro-upload-foto
```

- O `tipo` é um dos tipos de commit (ver abaixo).
- Se não houver issue, omite-se o número: `chore/configurar-ci`.
- A branch é apagada depois do merge.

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
- Como fazemos squash merge (ver abaixo), os commits dentro da branch podem ser mais informais. O que tem de seguir o formato é o **título do PR**.

## Pull requests

Todas as alterações entram na `main` por pull request.

| Regra | Acordo |
|---|---|
| Aprovações necessárias | 1 |
| Quem revê | Qualquer membro da equipa exceto o autor, de preferência alguém da mesma área |
| Testes obrigatórios a passar | Código: CI verde (quando existir). Só documentação: nenhum |
| Quem faz merge | O autor, depois de aprovado |
| Tipo de merge (merge / squash / rebase) | Squash |

O PR deve ter:

- **Título** no formato Conventional Commits (passa a ser a mensagem do commit na `main`).
- **Descrição** curta: o que muda e porquê.
- **Issue ligada** com `Closes #12`, quando existir. É isto que faz o GitHub Project mover o cartão no board e fechar a issue automaticamente depois do merge.

PRs pequenos, um tema por PR. São mais rápidos de rever e geram menos conflitos.

## Revisão

- Rever no prazo de **24 horas** (em dias úteis). Se não for possível, avisar no PR ou no canal da equipa.
- O que verificar:
  - Faz o que a issue pede e cumpre a [Definition of Done](definition-of-done.md).
  - É coerente com o resto da documentação e com as decisões já tomadas (ADRs).
  - Código: é legível, tem testes e não introduz problemas de segurança óbvios.
- Comentários bloqueantes pedem alterações. Sugestões opcionais começam por `nit:`.
- Quem abriu a conversa é quem a marca como resolvida.
- Correções triviais (gralhas, links, formatação) podem ser aprovadas sem discussão.

## Proteção da `main`

Regras a configurar no GitHub (*Settings → Branches*):

- [ ] Exigir pull request antes do merge
- [ ] Exigir 1 aprovação
- [ ] Bloquear push direto e force push
- [ ] Exigir CI verde antes do merge (quando existir CI)
- [ ] Permitir apenas squash merge
- [ ] Apagar branches automaticamente após o merge
