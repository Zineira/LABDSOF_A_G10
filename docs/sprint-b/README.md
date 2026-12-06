# Sprint B

**Estado:** Rascunho · **Responsável:** Francisco Leal · **Última revisão:** 2026-12-06

Como se construiu e como se opera o vertical slice do Sprint B. Os documentos estão numerados pela ordem de leitura. A coluna «Enunciado» diz a que entregável da secção 7.2.2 cada um responde. A tabela completa está em [docs/README.md](../README.md#correspondência-com-o-enunciado-sprint-2-secção-722).

Quem vem à review pode ler só o [14](14-guiao-da-review.md) e seguir os links a partir daí.

## Planeamento

| # | Documento | Para que serve | Enunciado | Responsável | Estado |
|---|---|---|---|---|---|
| 01 | [Reestimativa do sprint](01-reestimativa-do-sprint.md) | Os pontos do Sprint B reestimados pela equipa e o que o Sprint A nos ensinou | — | Henrique Dias | Aceite |

## Fundações técnicas

| # | Documento | Para que serve | Enunciado | Responsável | Estado |
|---|---|---|---|---|---|
| 02 | [Publicar e consumir eventos](02-publicar-e-consumir-eventos.md) | O envelope dos eventos, o outbox, os retries e a dead-letter queue | 6 | Francisco | Rascunho |
| 03 | [Convenções da base de dados](03-convencoes-da-base-de-dados.md) | Onde fica cada modelo e como cada fatia cria as suas tabelas | 3 | Nuno Oliveira | Aceite |

## Funcionalidades

| # | Documento | Para que serve | Enunciado | Responsável | Estado |
|---|---|---|---|---|---|
| 04 | [Registo de perdas](04-registo-de-perdas.md) | Registar a perda pelo formulário ou pelo assistente, e o que acontece a seguir | 8 | Lourenço Mendes | Rascunho |
| 05 | [Integração com o catálogo de espaços](05-integracao-catalogo-de-espacos.md) | O sistema externo de salas do ISEP, com cache e simulador, e o que acontece quando falha | 7, 13 | Lourenço Mendes | Rascunho |
| 06 | [Balcão: confirmar a posse e entregar](06-balcao-confirmar-posse-e-entregar.md) | Abrir o caso, confirmar a posse e entregar o objeto, e o evento `ClaimDecided` | — | Leonardo Gomes | Rascunho |

## Qualidade

| # | Documento | Para que serve | Enunciado | Responsável | Estado |
|---|---|---|---|---|---|
| 07 | [Plano de testes](07-plano-de-testes.md) | Que testes existem, onde correm e o que fica para o Sprint C | 10 | Leonardo Gomes | Em revisão |
| 08 | [Dataset de avaliação da IA](08-dataset-de-avaliacao-da-ia.md) | Os dados gerados para avaliar o assistente e a correspondência (EV-01) | — | Francisco | Rascunho |
| 09 | [Desempenho e escalabilidade](09-desempenho-e-escalabilidade.md) | O teste de carga, as métricas recolhidas e os resultados | — | Francisco | Rascunho |

## Operação

| # | Documento | Para que serve | Enunciado | Responsável | Estado |
|---|---|---|---|---|---|
| 10 | [Logs, health checks e métricas](10-logs-health-checks-e-metricas.md) | Logs em JSON com correlation ID, `/health` e `/metrics` | 12 | Leonardo | Rascunho |
| 11 | [Deploy no servidor de demo](11-deploy-no-servidor-de-demo.md) | O servidor, o deploy automático, o smoke test e o rollback | 11 | Leonardo | Rascunho |
| 12 | [Backup e reposição da base de dados](12-backup-e-reposicao-da-bd.md) | O backup diário e a reposição testada no CI | 13 | Francisco | Rascunho |
| 13 | [App sem IA](13-app-sem-ia.md) | Guião para mostrar que a jornada continua com a IA em baixo e com o email em baixo | 13 | Leonardo | Rascunho |

## Fecho

| # | Documento | Para que serve | Enunciado | Responsável | Estado |
|---|---|---|---|---|---|
| 14 | [Guião da review](14-guiao-da-review.md) | O que se mostra na review do Sprint B e por que ordem | — | Francisco Leal | Rascunho |
