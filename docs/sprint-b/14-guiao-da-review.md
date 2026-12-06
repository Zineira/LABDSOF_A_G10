# Review do Sprint B

**Estado:** Rascunho · **Responsável:** Francisco Leal · **Última revisão:** 2026-12-06

Guião da review do Sprint B (SB-01, #130), a 2026-12-06, segundo o [plano de review](../sprint-a/10-next-sprint-scope.md#plano-de-review). O Product Owner abre e fecha, e cada responsável apresenta a sua fatia. A resposta à pergunta da review é uma proposta, a confirmar pela equipa antes da apresentação.

## 1. Abertura (Product Owner)

**Objetivo do sprint:** um membro da comunidade recupera um objeto perdido através do produto, de ponta a ponta e num ambiente em produção, com a IA ou, se esta falhar, com regras ([doc 10](../sprint-a/10-next-sprint-scope.md#objetivo-do-sprint)).

**O que mudou no board depois da review do Sprint A (FB-02).** As issues foram o ponto mais criticado, e o Sprint A teve 40 pontos estimados e cerca de 92 na realidade ([investor-feedback.md](../feedback/investor-feedback.md)). O board passou a planear o trabalho em vez de o registar no fim:

- épicos com responsável e «Pronto quando»;
- estimativas feitas pela equipa, só nas sub-issues, e o sprint reestimado de 102 para 145 pontos ([01-reestimativa-do-sprint.md](01-reestimativa-do-sprint.md));
- as issues grandes divididas em sub-issues (US-08, US-12 e EN-03);
- um responsável por issue, dependências como *Blocked by* e datas no Target date;
- regras novas na DoR, na DoD, na metodologia e no git-workflow.

**Resultado no board** ([Resultado do Sprint B](../sprint-a/09-product-backlog.md#resultado-do-sprint-b)): 140 de 150 pontos feitos (93%), mais 7 antecipados do Sprint C, o que dá uma velocidade de 147. Passaram para o Sprint C a US-11, a US-08.2 e a RS-01 (10 pontos).

## 2. Demo

Já preparada e ensaiada:

- **A jornada principal de ponta a ponta, em produção**, em https://158-158-40-41.sslip.io ([11-deploy-no-servidor-de-demo.md](11-deploy-no-servidor-de-demo.md)): registar a perda pelo assistente, registar o objeto, validar a sugestão, receber o aviso, confirmar a posse e entregar.
- **A mesma jornada com a IA desligada** (EN-08), seguindo o [guião do modo degradado](13-app-sem-ia.md): o assistente passa às perguntas fixas e a correspondência pontua com regras. O guião mostra também o email em baixo, com o aviso a ficar na aplicação.

## 3. A pergunta da review

> O produto já entrega valor observável aos utilizadores, e a equipa consegue fazer o deploy, monitorizá-lo e operá-lo? (secção 7.2 do enunciado)

**Resposta proposta: sim, com limites que já conhecemos e que estão no Sprint C.**

### Entrega valor?

Sim. A demo mostra um objeto a voltar ao dono, em produção, sem nada do inventário exposto online (FB-01):

- quem perdeu regista a perda pelo assistente ou pelo formulário, com o local escolhido no catálogo de espaços, e acompanha-a em «As minhas perdas»;
- o vigilante regista o objeto com um código de custódia e vê-o no inventário;
- o sistema sugere a correspondência ao vigilante, com o modelo local ou por regras;
- depois de o vigilante validar, o dono recebe um aviso por email e na aplicação, sem detalhes do objeto;
- a posse é confirmada no balcão e a entrega fica registada.

Limites:

- O valor ainda não foi medido com utilizadores reais. A adoção pelos balcões (A1, RS-01) e os testes de usabilidade (EV-03) são do Sprint C.
- O assistente é lento: 16 s por resposta com o modelo carregado e 30 s a frio, contra os 5 s do NFR-04 ([09-desempenho-e-escalabilidade.md](09-desempenho-e-escalabilidade.md#resultados), #223).
- A sugestão aparece ao vigilante como «100%», como se fosse certa (#224), e quem perdeu não vê que as sugestões ainda estão a ser calculadas (#227).

### A equipa consegue fazer o deploy, monitorizar e operar?

Sim:

- **Deploy:** cada merge na `main` que passe no CI vai para produção sozinho, com HTTPS, smoke test e rollback automático para a versão anterior se a nova não ficar saudável ([11-deploy-no-servidor-de-demo.md](11-deploy-no-servidor-de-demo.md)).
- **Monitorizar:** logs em JSON com correlation ID ao longo da api, do broker e do worker, `/health` e `/metrics` na api e no worker ([10-logs-health-checks-e-metricas.md](10-logs-health-checks-e-metricas.md)).
- **Operar com falhas:** a jornada continua sem a IA e sem o email ([13-app-sem-ia.md](13-app-sem-ia.md)); os eventos não se perdem, graças ao outbox, aos retries e à dead-letter queue ([02-publicar-e-consumir-eventos.md](02-publicar-e-consumir-eventos.md)); há backup diário, com a reposição testada no CI em cada PR ([12-backup-e-reposicao-da-bd.md](12-backup-e-reposicao-da-bd.md)).

Limites:

- Ainda não há dashboard: as métricas leem-se no `/metrics` (EN-10, Sprint C).
- O desempenho só foi medido no portátil, e falta medir em produção (EV-06, #76).
- No dia da review encontrámos uma falha no guia de deploy: não dizia que o servidor precisava do `MATCHING_DB_PASSWORD` (#247).
- A api ainda usa o utilizador administrador da base de dados até ao Sprint C ([ADR-004](../adr/ADR-004-base-de-dados.md)).

## 4. Fatias, pela ordem da jornada

| Ordem | Fatia | Quem | O que mostra |
|---|---|---|---|
| 1 | F1 Perdas e acompanhamento | Lourenço | Assistente e formulário da perda, catálogo de espaços, «As minhas perdas», contratos da api e dos eventos, teste E2E da jornada |
| 2 | F2 Portaria e identidade | Nuno | Login simulado e papéis, registo do objeto com código de custódia, inventário da portaria, página de onde entregar |
| 3 | F4 Correspondência e IA | Henrique | Sugestões com o modelo local e por regras, explicação, validação pelo vigilante, dados pessoais fora do modelo |
| 4 | F5 Notificações e plataforma | Francisco | Eventos com outbox e dead-letter queue, aviso por email e na aplicação, preferências, CI, backups, dataset de avaliação e teste de carga |
| 5 | F3 Confirmação e entrega | Leonardo | Abrir o caso, confirmar a posse e entregar no balcão; deploy contínuo, logs, health checks, métricas e modo degradado |

## 5. Fecho (Product Owner)

O que passa para o Sprint C e porquê, a partir da tabela «O que não fica feito» do [Resultado do Sprint B](../sprint-a/09-product-backlog.md#resultado-do-sprint-b), que se confirma nesta review. O feedback dos docentes fica registado no FB-03 (#152).
