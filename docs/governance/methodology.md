# Metodologia de trabalho

**Estado:** Aceite · **Última revisão:** 2026-12-06

## Framework

Scrum, porque o projeto está dividido em três sprints com objetivos e entregas definidos, e a equipa tem Product Owner e Scrum Master ([Equipa e responsabilidades](team.md)).

## Sprints

| Sprint | Início | Fim | Objetivo |
|---|---|---|---|
| A | 2026-09-15 | 2026-11-01 | Descobrir, validar e desenhar |
| B | 2026-11-02 | 2026-12-06 | Construir e operar o vertical slice do MVP |
| C | 2026-12-07 | 2027-01-03 | Avaliar, consolidar e apresentar |

Cada sprint corresponde a uma iteração com o mesmo nome no campo **Iteration** do Project. O objetivo de cada sprint está também no README do Project.

## Eventos

| Evento | Quando | Como |
|---|---|---|
| Planning | No início de cada sprint | A equipa escolhe as issues em Ready da view Sprint Planning, confirma as estimativas e escreve o objetivo no primeiro *status update* do Project |
| Daily | Nos dias úteis | Assíncrona, no Discord: o que fiz, o que vou fazer e o que me bloqueia |
| Revisão do board | À segunda e à quinta | O Scrum Master vê se os cartões refletem o trabalho e pergunta pelos que estão parados há mais de 2 dias |
| Ponto a meio | A meio de cada sprint | *Status update* do Project: on track, at risk ou off track, com os pontos já em Done |
| Review | Na última semana de cada sprint, antes da entrega | Demonstração do que ficou pronto |
| Retrospetiva | Último evento do sprint, logo a seguir à review, com 3 horas no máximo | A equipa inspeciona as pessoas, as interações, os processos, as ferramentas, a DoR e a DoD. Responde ao que correu bem, aos problemas que teve e ao que se compromete a melhorar, e as melhorias com mais impacto entram como issues no sprint seguinte ([retrospetivas](retrospetivas.md)) |

## Adaptação a imprevistos

- **Replaneamento:** se a meio do sprint a velocidade mostrar que o âmbito não cabe, o Product Owner e a equipa decidem o que sai, em vez de deixar tudo a meio. Sai primeiro o que não é `Must`, pela ordem definida no [âmbito do sprint](../sprint-a/10-next-sprint-scope.md#riscos): no Sprint B, a US-11, depois a simplificação da US-26 e da US-08.
- **Bloqueios:** uma issue parada por algo de fora da equipa (docentes, balcões, decisão externa) leva a label `blocked` e é falada na daily seguinte, para alguém a desbloquear ou ela sair do sprint. Uma issue que espera por outra da equipa não é `blocked`: fica ligada a ela como *Blocked by*.
- **Mudanças de âmbito ou de decisões:** o feedback dos docentes fica em [investor-feedback.md](../feedback/investor-feedback.md), no próprio dia, e as decisões técnicas em ADR. O backlog é atualizado no mesmo PR, como aconteceu com o FB-01 e o FB-02.

## Avaliação da metodologia

Em cada retrospetiva, a equipa vê o que correu bem, o que mudar e se a [Definition of Ready](definition-of-ready.md) e a [Definition of Done](definition-of-done.md) continuam a servir. O que se decide mudar fica registado neste documento e nos da governança, com a data da revisão, e é verificado na retrospetiva seguinte. O registo de cada retrospetiva está em [retrospetivas.md](retrospetivas.md).

| Data | Alteração | Porquê |
|---|---|---|
| 2026-12-01 | Revisão do board pelo Scrum Master, *status updates*, no máximo 2 issues In progress por pessoa, épicos com responsável e "Pronto quando", pontos só nas folhas, datas e dependências nos campos do Project | O board foi preenchido em lote no fim do Sprint A e ficou parado no Sprint B; os docentes criticaram as issues na review do Sprint A ([FB-02](../feedback/investor-feedback.md)) |
| 2026-12-06 | A retrospetiva segue o Scrum Guide: o que se inspeciona, as três perguntas e as melhorias como issues do sprint seguinte, com registo em [retrospetivas.md](retrospetivas.md) | Seguir o mesmo formato em todas as retrospetivas, a começar pela do Sprint A (SA-19, #249) |

## Ferramentas

| Para quê | Ferramenta |
|---|---|
| Backlog e sprints | [GitHub Project "Backlog"](https://github.com/users/Zineira/projects/3) |
| Código e documentação | GitHub |
| Comunicação | Discord |

## Fluxo de uma tarefa

Cada issue é criada antes de o trabalho começar e passa pelos estados do campo **Status** do Project:

| Estado | Significa | Quem move |
|---|---|---|
| Backlog | Registada, ainda por detalhar | Automático ao criar a issue (*Item added to project*) |
| Refinement | A ser detalhada: descrição, critérios de aceitação, estimativa | Product Owner |
| Ready | Cumpre a [Definition of Ready](definition-of-ready.md) | Product Owner |
| To-Do | Escolhida para o sprint no planning, com iteração atribuída | Equipa, no planning |
| In progress | Alguém está a trabalhar nela; no máximo 2 por pessoa | Quem a atribuiu a si, ao criar a branch; automático quando a revisão pede alterações (*Code changes requested*) |
| in Review | PR aberto à espera de revisão | Automático ao ligar o PR à issue (*Pull request linked to issue*) |
| in Testing | PR aprovado, a ser validado antes do merge | Automático quando o PR é aprovado (*Code review approved*) |
| Done | Cumpre a [Definition of Done](definition-of-done.md) | Automático no merge do PR (*Pull request merged*) ou ao fechar a issue (*Item closed*); passar a Done fecha a issue (*Auto-close issue*) |

Para os estados automáticos funcionarem, o PR tem de ter `Closes #<issue>` na descrição (ver [Convenções de Git](git-workflow.md#pull-requests)).

### Views

| View | Mostra | Para quê |
|---|---|---|
| Backlog | Tudo o que não está em Done, agrupado por épico | Ver e priorizar o trabalho pendente |
| Sprint Planning | Issues em Ready na próxima iteração | Escolher o que entra no próximo sprint |
| Board | Issues do sprint atual, a partir de To-Do | Acompanhar o sprint no dia a dia |
| Current iteration | Todas as issues do sprint atual | Ver o sprint em lista |
| Roadmap | Issues entre o Start date e o Target date | Ver o plano do sprint e o que se atrasa |
| My items | Issues atribuídas a quem está a ver | Ver o próprio trabalho |

### Labels e campos

| Label | Uso |
|---|---|
| `story` | Quem usa o produto vê o resultado |
| `task` | Trabalho técnico, de gestão ou documentação, que quem usa o produto não vê |
| `bug` | Algo que não funciona |
| `epic` | Agrupa as issues de um resultado, como sub-issues. Tem um responsável e um "Pronto quando", e não tem Status, Priority, Estimate nem Iteration: o progresso vem do campo *Sub-issues progress* |
| `blocked` | Parada por algo de fora da equipa: docentes, balcões ou uma decisão externa |

| Campo | Uso |
|---|---|
| Priority | MoSCoW: Must, Should, Could, Won't |
| Estimate | Story points (1, 2, 3, 5, 8), só em issues sem sub-issues; ver [escala de estimativa](../sprint-a/09-product-backlog.md#escala-de-estimativa). Cerimónias, feedback e gestão não têm pontos |
| Iteration | Sprint em que a issue é feita |
| Start date e Target date | Quando a issue começa e acaba dentro do sprint |
| Assignees | Um só responsável por issue |
| *Blocked by* (relação do GitHub) | Issues da equipa que têm de estar feitas antes |

Os IDs no título dizem o tipo de trabalho: US (história), EN (técnica), EV (avaliação, qualidade e entrega final), RS (research), FB (feedback) e EP (épico). Só SA, SB e SC dizem o sprint, porque são cerimónias e entregas desse sprint. Uma sub-issue mantém o ID da mãe com um número (US-08.1).
