# Documentação

Documentação do projeto Lost&Found (LABDSOF 2026/27).

## Estrutura

| Pasta | Conteúdo |
|---|---|
| [`sprint-a/`](sprint-a/) | Proposta de solução entregue no Sprint A: 01–10 seguem os itens pedidos no Moodle, 11–13 cobrem os restantes entregáveis do enunciado |
| [`sprint-b/`](sprint-b/README.md) | Como foi construído e como se opera o vertical slice do Sprint B, numerado pela ordem de leitura: o [índice](sprint-b/README.md) diz para que serve cada documento e a que entregável do enunciado responde |
| [`governance/`](governance/) | Equipa, metodologia, DoR, DoD e convenções de Git |
| [`research/`](research/) | Entrevistas, inquéritos, análise de concorrência e limitações |
| [`adr/`](adr/) | Architecture Decision Records |
| [`feedback/`](feedback/) | Feedback dos docentes (investidores) e decisões revistas |
| [`diagrams/`](diagrams/) | Imagens e ficheiros-fonte dos diagramas |
| [`releases/`](releases/) | Notas de cada versão. Ao fazer push da tag `vX.Y.Z`, o workflow [`release.yml`](../.github/workflows/release.yml) constrói as imagens e cria a release em rascunho com as notas |
| [`getting-started.md`](getting-started.md) | Como correr o projeto: instalação, desenvolvimento, testes e problemas comuns |
| [`ai-usage.md`](ai-usage.md) | Registo do uso de IA no projeto |

## Correspondência com o enunciado (Sprint 1, secção 7.1.2)

| Entregável | Onde |
|---|---|
| 1. Problem and Opportunity Report | [01](sprint-a/01-product-vision.md) (comunidade, problema, evidência), [02](sprint-a/02-personas.md) (stakeholders), [06](sprint-a/06-assumptions-and-dependencies.md) (pressupostos e riscos) |
| 2. Market and Competitor Analysis | [research/](research/README.md), [01](sprint-a/01-product-vision.md) (diferenciação) |
| 3. User Research | [research/](research/README.md) |
| 4. Product Vision | [01](sprint-a/01-product-vision.md), [02](sprint-a/02-personas.md), [03](sprint-a/03-user-journeys.md) |
| 5. Product Backlog | [09](sprint-a/09-product-backlog.md), [10](sprint-a/10-next-sprint-scope.md) |
| 6. Responsible AI Opportunity Assessment | [11](sprint-a/11-responsible-ai.md) |
| 7. Technical Design | [04](sprint-a/04-domain-model.md), [05](sprint-a/05-architecture-and-technology.md) |
| 8. Architecture Decision Records | [adr/](adr/README.md) |
| 9. Security and Privacy Assessment | [12](sprint-a/12-security-and-privacy.md) |
| 10. Walking Skeleton | [13](sprint-a/13-walking-skeleton.md) e código no repositório |

## Correspondência com o enunciado (Sprint 2, secção 7.2.2)

Estado a 2026-12-06, dia da review do Sprint B. O que ficou por fazer está no doc 09 (secção «Resultado do Sprint B»).

| Entregável | Onde | Estado |
|---|---|---|
| 1. Functional client application | `code/apps/web` (Next.js); como correr em [getting-started.md](getting-started.md) | Feito |
| 2. Authentication and authorization | Login simulado com papéis de membro, vigilante e administrador ([ADR-007](adr/ADR-007-autenticacao.md), US-01); todos os endpoints exigem sessão e os do vigilante exigem o papel. Riscos em [12](sprint-a/12-security-and-privacy.md) (T-11) | Feito; os testes de permissões por papel nos endpoints sensíveis correm no CI (US-02, #262) |
| 3. Persistent data storage | PostgreSQL com o schema `cases` da api e o `matching` do worker, cada um com o seu utilizador ([ADR-004](adr/ADR-004-base-de-dados.md), [03-convencoes-da-base-de-dados.md](sprint-b/03-convencoes-da-base-de-dados.md)) | Feito |
| 4. Documented API contracts | OpenAPI da api e do worker e JSON Schema dos eventos em [`code/contracts/`](../code/contracts/README.md), verificados por testes de contrato no CI | Feito |
| 5. At least two backend components | api e worker ([05](sprint-a/05-architecture-and-technology.md), [ADR-002](adr/ADR-002-fronteiras-do-backend.md)) | Feito |
| 6. One meaningful asynchronous workflow | Perda ou objeto registado → correspondência no worker → sugestão → validação → aviso ao dono, com outbox e RabbitMQ ([02-publicar-e-consumir-eventos.md](sprint-b/02-publicar-e-consumir-eventos.md), [ADR-005](adr/ADR-005-comunicacao-assincrona.md)) | Feito |
| 7. Initial external-system integration | Catálogo de espaços do ISEP, com cache e simulador ([05-integracao-catalogo-de-espacos.md](sprint-b/05-integracao-catalogo-de-espacos.md), [ADR-006](adr/ADR-006-integracao-externa.md)), e envio de email por SMTP (Mailpit) | Feito, contra simuladores |
| 8. First version of the AI-assisted capability | Assistente de registo da perda e pontuação da correspondência com um modelo local ([11](sprint-a/11-responsible-ai.md#estado-no-fim-do-sprint-b), [04-registo-de-perdas.md](sprint-b/04-registo-de-perdas.md)) | Feito; avaliada no Sprint C ([EV-02](sprint-c/avaliacao-da-ia.md)) |
| 9. Non-AI baseline or fallback | Correspondência por regras e formulário de perda, como baseline e como fallback ([11](sprint-a/11-responsible-ai.md#baseline-ou-fallback-sem-ia)) | Feito |
| 10. Automated unit, integration, and relevant end-to-end tests | [07-plano-de-testes.md](sprint-b/07-plano-de-testes.md): unitários, integração, contrato, dados pessoais, containers e reposição do backup | Feito. O E2E da jornada completa pela api corre no CI (EN-09, #241); os testes da web e o E2E no browser são do Sprint C |
| 11. CI/CD pipeline | [`ci.yml`](../.github/workflows/ci.yml) (audit, lint, build, testes, imagens) e [`deploy.yml`](../.github/workflows/deploy.yml) (deploy automático com smoke test e rollback): [11-deploy-no-servidor-de-demo.md](sprint-b/11-deploy-no-servidor-de-demo.md), [ADR-008](adr/ADR-008-deployment-e-ci-cd.md) | Feito |
| 12. Structured logging, health checks, and initial metrics | Logs em JSON com correlation ID, `/health` e `/metrics` na api e no worker ([10-logs-health-checks-e-metricas.md](sprint-b/10-logs-health-checks-e-metricas.md)) | Feito; sem dashboard (Sprint C) |
| 13. Demonstration of at least one failure condition | Modelo em baixo e email em baixo ([13-app-sem-ia.md](sprint-b/13-app-sem-ia.md)); catálogo de espaços em baixo, com o simulador ([05-integracao-catalogo-de-espacos.md](sprint-b/05-integracao-catalogo-de-espacos.md)); backups com reposição testada ([12-backup-e-reposicao-da-bd.md](sprint-b/12-backup-e-reposicao-da-bd.md)) | Feito |
| 14. Updated backlog and architecture documentation | [09](sprint-a/09-product-backlog.md) (secção «Resultado do Sprint B»), [05](sprint-a/05-architecture-and-technology.md) (secção «O que mudou no Sprint B») e os [ADRs](adr/README.md) | Feito (SB-02, #222) |

## Regras

- Cada documento indica no topo o seu **estado**: `Por preencher`, `Rascunho`, `Em revisão`, `Aprovado`, `Aceite` (acordos e decisões da equipa, como a governança e os ADRs) ou `Concluído` (entregue no fim de um sprint).
- As secções a preencher estão assinaladas com `<!-- A preencher -->`.
- O que for suposição e não evidência fica identificado como tal.
