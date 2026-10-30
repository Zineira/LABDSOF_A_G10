# Metodologia de trabalho

**Estado:** Rascunho · **Última revisão:** 2026-10-26

## Framework

<!-- A preencher: Scrum, Kanban ou outro, e porquê. -->

## Sprints

| Sprint | Início | Fim | Objetivo |
|---|---|---|---|
| A | 2026-09-15 | 2026-11-01 | Descobrir, validar e desenhar |
| B | 2026-11-02 | 2026-12-06 | Construir e operar o vertical slice do MVP |
| C | 2026-12-07 | 2027-01-03 | Avaliar, consolidar e apresentar |

Cada sprint corresponde a uma iteração com o mesmo nome no campo **Iteration** do Project.

## Eventos

<!-- A preencher: planning, daily, review, retrospetiva. -->

## Ferramentas

| Para quê | Ferramenta |
|---|---|
| Backlog e sprints | [GitHub Project "Backlog"](https://github.com/users/Zineira/projects/3) |
| Código e documentação | GitHub |
| Comunicação |  |

## Fluxo de uma tarefa

Cada issue passa pelos estados do campo **Status** do Project:

| Estado | Significa | Quem move |
|---|---|---|
| Backlog | Registada, ainda por detalhar | Automático ao criar a issue (*Item added to project*) |
| Refinement | A ser detalhada: descrição, critérios de aceitação, estimativa | Product Owner |
| Ready | Cumpre a [Definition of Ready](definition-of-ready.md) | Product Owner |
| To-Do | Escolhida para o sprint no planning, com iteração atribuída | Equipa, no planning |
| In progress | Alguém está a trabalhar nela | Quem a atribuiu a si; automático quando a revisão pede alterações (*Code changes requested*) |
| in Review | PR aberto à espera de revisão | Automático ao ligar o PR à issue (*Pull request linked to issue*) |
| in Testing | PR aprovado, a ser validado antes do merge | Automático quando o PR é aprovado (*Code review approved*) |
| Done | Cumpre a [Definition of Done](definition-of-done.md) | Automático no merge do PR (*Pull request merged*) ou ao fechar a issue (*Item closed*); passar a Done fecha a issue (*Auto-close issue*) |

Para os estados automáticos funcionarem, o PR tem de ter `Closes #<issue>` na descrição (ver [Convenções de Git](git-workflow.md#pull-requests)).

### Views

| View | Mostra | Para quê |
|---|---|---|
| Backlog | Tudo o que não está em Done | Ver e priorizar o trabalho pendente |
| Sprint Planning | Issues em Ready sem iteração | Escolher o que entra no próximo sprint |
| Board | Issues do sprint atual, a partir de To-Do | Acompanhar o sprint no dia a dia |
| Current iteration | Todas as issues do sprint atual | Ver o sprint em lista |
| Roadmap | Issues numa linha temporal | Visão de médio prazo |
| My items | Issues atribuídas a quem está a ver | Ver o próprio trabalho |

### Labels e campos

| Label | Uso |
|---|---|
| `story` | Funcionalidade do ponto de vista do utilizador |
| `task` | Trabalho técnico, de gestão ou documentação |
| `bug` | Algo que não funciona |
| `epic` | Agrupa várias stories; as stories ficam como sub-issues |
| `blocked` | Parada por dependência ou decisão externa |

| Campo | Uso |
|---|---|
| Priority | MoSCoW: Must, Should, Could, Won't |
| Estimate | Story points (1, 2, 3, 5, 8); ver [escala de estimativa](../sprint-a/09-product-backlog.md#escala-de-estimativa) |
| Iteration | Sprint em que a issue é feita |
| Assignees | Quem está a trabalhar na issue |

Usamos só o campo **Estimate**; o campo *Size* não é usado.
