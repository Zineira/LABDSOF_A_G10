# Metodologia de trabalho

**Estado:** Aceite · **Última revisão:** 2026-11-01

## Framework

Scrum, porque o projeto está dividido em três sprints com objetivos e entregas definidos, e a equipa tem Product Owner e Scrum Master ([Equipa e responsabilidades](team.md)).

## Sprints

| Sprint | Início | Fim | Objetivo |
|---|---|---|---|
| A | 2026-09-15 | 2026-11-01 | Descobrir, validar e desenhar |
| B | 2026-11-02 | 2026-12-06 | Construir e operar o vertical slice do MVP |
| C | 2026-12-07 | 2027-01-03 | Avaliar, consolidar e apresentar |

Cada sprint corresponde a uma iteração com o mesmo nome no campo **Iteration** do Project.

## Eventos

| Evento | Quando | Como |
|---|---|---|
| Planning | No início de cada sprint | A equipa faz o refinement das issues e escolhe as que estão em Ready para entrar no sprint |
| Daily | Nos dias úteis | Assíncrona, no Discord: o que fiz, o que vou fazer e o que me bloqueia |
| Review | Na última semana de cada sprint, antes da entrega | Demonstração do que ficou pronto |
| Retrospetiva | Logo a seguir à review | O que manter, o que mudar e uma ação concreta |

## Adaptação a imprevistos

- **Replaneamento:** se a meio do sprint a velocidade mostrar que o âmbito não cabe, o Product Owner e a equipa decidem o que sai, em vez de deixar tudo a meio. Sai primeiro o que não é `Must`, pela ordem definida no [âmbito do sprint](../sprint-a/10-next-sprint-scope.md#riscos): no Sprint B, a US-11, depois a simplificação da US-26 e da US-08.
- **Bloqueios:** uma issue parada por dependência ou decisão externa leva a label `blocked` e é falada na daily seguinte, para alguém a desbloquear ou ela sair do sprint.
- **Mudanças de âmbito ou de decisões:** o feedback dos docentes fica em [investor-feedback.md](../feedback/investor-feedback.md) e as decisões técnicas em ADR. O backlog é atualizado no mesmo PR, como aconteceu com o FB-01.

## Avaliação da metodologia

Em cada retrospetiva, a equipa vê o que correu bem, o que mudar e se a [Definition of Ready](definition-of-ready.md) e a [Definition of Done](definition-of-done.md) continuam a servir. O que se decide mudar fica registado neste documento e nos da governança, com a data da revisão, e é verificado na retrospetiva seguinte.

## Ferramentas

| Para quê | Ferramenta |
|---|---|
| Backlog e sprints | [GitHub Project "Backlog"](https://github.com/users/Zineira/projects/3) |
| Código e documentação | GitHub |
| Comunicação | Discord |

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
