# Equipa e responsabilidades

**Estado:** Aceite · **Última revisão:** 2026-11-01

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
| F1 Perdas e acompanhamento | Registo e acompanhamento de perdas, catálogo de espaços, participação, usabilidade e acessibilidade | Lourenço Mendes |
| F2 Portaria e identidade | Login e papéis, registo de encontrados, inventário e indicadores, logs | Nuno Oliveira |
| F3 Confirmação e entrega | Confirmação de posse no balcão, entrega, retenção, FB-01, deploy | Leonardo Gomes |
| F4 Correspondência e IA | Extração, sugestões, fallback por regras, salvaguardas e avaliação de IA | Henrique Dias |
| F5 Notificações e plataforma | Notificações, broker de eventos, CI, backups, desempenho | Francisco Leal |

Além da sua fatia, o Product Owner (Henrique Dias) é responsável pelo backlog, pela documentação de produto e pela coordenação da entrega final.

## Acordos de equipa

| Tema | Acordo |
|---|---|
| Daily | Assíncrona no Discord, sem hora fixa: cada um escreve o que fez, o que vai fazer e o que o bloqueia. Um bloqueio é falado no próprio dia |
| Sprint review | Na última semana de cada sprint, antes da entrega, com os docentes; plano no [âmbito do sprint](../sprint-a/10-next-sprint-scope.md#plano-de-review) |
| Retrospetiva | Depois de cada review, no Discord, conduzida pelo Scrum Master: o que correu bem, o que mudar e se a DoR e a DoD continuam a servir |
| Canal de comunicação | Discord |
| Revisão de pull requests | 1 aprovação de outro membro antes do merge; regras em [Convenções de Git](git-workflow.md) |

## Avaliação de pares

No fim de cada sprint, cada membro avalia a contribuição de todos, incluindo a sua, de -2 a 2 (0 é uma contribuição igual à do resto da equipa). A folha base, já com os números e os nomes, está em [peer-and-self-assessment.xlsx](peer-and-self-assessment.xlsx): cada um faz uma cópia, preenche a sua linha e entrega-a no Moodle. As folhas preenchidas não entram no repositório, porque as notas são individuais.
