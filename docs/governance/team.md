# Equipa e responsabilidades

**Estado:** Aceite · **Última revisão:** 2026-12-06

## Papéis

| Nome | Papel Scrum | Área principal | Área secundária |
|---|---|---|---|
| Henrique Dias | Product Owner | Produto e documentação | IA responsável |
| Leonardo Gomes | Scrum Master | Visão do produto, personas e jornadas | Análise de mercado |
| Lourenço Mendes | Developer | Research com utilizadores | Riscos e custos de operação |
| Nuno Oliveira | Developer | Arquitetura e modelo de domínio | Requisitos não funcionais |
| Francisco Leal | Developer | Plataforma e DevOps | Segurança e privacidade |

Todos os membros fazem também QA: cada PR é revisto por outro membro.

O papel de Scrum Master não roda por sprint: fica com o Leonardo até ao fim do projeto, para haver continuidade na facilitação e no acompanhamento do board.

## Fatias verticais

Cada pessoa é dona de uma fatia de ponta a ponta (interface, API, dados, testes e observabilidade), para evitar dependências entre camadas. Detalhe em [09-product-backlog.md](../sprint-a/09-product-backlog.md#divisão-por-fatias-verticais).

| Fatia | O que inclui | Responsável |
|---|---|---|
| F1 Perdas e acompanhamento | Registo e acompanhamento de perdas, catálogo de espaços, contratos de API, testes E2E, participação, usabilidade e acessibilidade | Lourenço Mendes |
| F2 Portaria e identidade | Login e papéis, registo de encontrados, inventário e indicadores, convenções da base de dados, limitações e arquitetura final | Nuno Oliveira |
| F3 Confirmação e entrega | Confirmação de posse no balcão, entrega, retenção, FB-01, deploy, logs, health checks, dashboard, demo de falha, plano de testes e guia de operação | Leonardo Gomes |
| F4 Correspondência e IA | Extração, sugestões, fallback por regras, salvaguardas e avaliação de IA | Henrique Dias |
| F5 Notificações e plataforma | Notificações, broker de eventos, CI, backups, desempenho, revisão de segurança, release e demo de resiliência | Francisco Leal |

A 2026-12-01, os logs, o plano de testes e a demo de falha do Sprint B passaram do Nuno e do Henrique para o Leonardo, e a revisão de segurança do Sprint C passou do Leonardo para o Francisco, para equilibrar os pontos de cada fatia.

Além da sua fatia, o Product Owner (Henrique Dias) é responsável pelo backlog, pela documentação de produto e pela coordenação da entrega final.

Cada épico do board tem um responsável (o *assignee* do épico), que responde pela coerência do que lá está, mesmo quando as issues são de outras fatias.

## Revisores

Cada pessoa tem um revisor fixo, escolhido por quem consome o seu trabalho. Pede-se a revisão ao abrir o PR; sem resposta em 24 horas, revê qualquer outro membro.

| Autor do PR | Revisor | Porquê |
|---|---|---|
| Lourenço Mendes | Henrique Dias | O F4 consome as perdas (`LostItemReported`) |
| Nuno Oliveira | Leonardo Gomes | O F3 usa os objetos e os detalhes privados no balcão |
| Leonardo Gomes | Nuno Oliveira | A entrega fecha os objetos e as perdas, que são do F2 e do F1 |
| Henrique Dias | Francisco Leal | O F5 consome a validação (`SuggestionValidated`) |
| Francisco Leal | Lourenço Mendes | A plataforma e o CI afetam todos, e o Lourenço faz os testes E2E |

## Acordos de equipa

| Tema | Acordo |
|---|---|
| Daily | Assíncrona no Discord, sem hora fixa: cada um escreve o que fez, o que vai fazer e o que o bloqueia. Um bloqueio é falado no próprio dia |
| Sprint review | Na última semana de cada sprint, antes da entrega, com os docentes; plano no [âmbito do sprint](../sprint-a/10-next-sprint-scope.md#plano-de-review) |
| Retrospetiva | Logo a seguir a cada review, no Discord, conduzida pelo Scrum Master, como está na [metodologia](methodology.md#eventos). O registo fica em [retrospetivas.md](retrospetivas.md) |
| Canal de comunicação | Discord |
| Revisão de pull requests | 1 aprovação do revisor fixo (ver [Revisores](#revisores)) antes do merge; regras em [Convenções de Git](git-workflow.md) |
| Board | O cartão anda com o trabalho: In progress ao criar a branch, no máximo 2 por pessoa. O Scrum Master revê o board à segunda e à quinta |

## Avaliação de pares

No fim de cada sprint, cada membro avalia a contribuição de todos, incluindo a sua, de -2 a 2 (0 é uma contribuição igual à do resto da equipa). A folha é partilhada pela equipa e está em [peer-and-self-assessment.xlsx](peer-and-self-assessment.xlsx): cada um preenche a sua linha (as colunas são os colegas avaliados) e faz commit por PR. A folha completa é a que se entrega no Moodle.
