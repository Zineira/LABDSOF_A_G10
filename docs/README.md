# Documentação

Documentação do projeto Lost&Found (LABDSOF 2026/27).

## Estrutura

| Pasta | Conteúdo |
|---|---|
| [`sprint-a/`](sprint-a/) | Proposta de solução entregue no Sprint A: 01–10 seguem os itens pedidos no Moodle, 11–13 cobrem os restantes entregáveis do enunciado |
| [`sprint-b/`](sprint-b/) | Como foi construído e como se opera o vertical slice do Sprint B: eventos, base de dados, balcão, perdas, espaços, observabilidade, deploy, backup, modo degradado, plano de testes, desempenho, dataset de avaliação da IA, a reestimativa e o guião da review |
| [`governance/`](governance/) | Equipa, metodologia, DoR, DoD e convenções de Git |
| [`research/`](research/) | Entrevistas, inquéritos, análise de concorrência e limitações |
| [`adr/`](adr/) | Architecture Decision Records |
| [`feedback/`](feedback/) | Feedback dos docentes (investidores) e decisões revistas |
| [`diagrams/`](diagrams/) | Imagens e ficheiros-fonte dos diagramas |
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
| 3. Persistent data storage | PostgreSQL com o schema `cases` da api e o `matching` do worker, cada um com o seu utilizador ([ADR-004](adr/ADR-004-base-de-dados.md), [base-de-dados.md](sprint-b/base-de-dados.md)) | Feito |
| 4. Documented API contracts | OpenAPI da api e do worker e JSON Schema dos eventos em [`code/contracts/`](../code/contracts/README.md), verificados por testes de contrato no CI | Feito |
| 5. At least two backend components | api e worker ([05](sprint-a/05-architecture-and-technology.md), [ADR-002](adr/ADR-002-fronteiras-do-backend.md)) | Feito |
| 6. One meaningful asynchronous workflow | Perda ou objeto registado → correspondência no worker → sugestão → validação → aviso ao dono, com outbox e RabbitMQ ([eventos.md](sprint-b/eventos.md), [ADR-005](adr/ADR-005-comunicacao-assincrona.md)) | Feito |
| 7. Initial external-system integration | Catálogo de espaços do ISEP, com cache e simulador ([espacos.md](sprint-b/espacos.md), [ADR-006](adr/ADR-006-integracao-externa.md)), e envio de email por SMTP (Mailpit) | Feito, contra simuladores |
| 8. First version of the AI-assisted capability | Assistente de registo da perda e pontuação da correspondência com um modelo local ([11](sprint-a/11-responsible-ai.md#estado-no-fim-do-sprint-b), [perdas.md](sprint-b/perdas.md)) | Feito; a avaliação (EV-02) é do Sprint C |
| 9. Non-AI baseline or fallback | Correspondência por regras e formulário de perda, como baseline e como fallback ([11](sprint-a/11-responsible-ai.md#baseline-ou-fallback-sem-ia)) | Feito |
| 10. Automated unit, integration, and relevant end-to-end tests | [plano-de-testes.md](sprint-b/plano-de-testes.md): unitários, integração, contrato, dados pessoais, containers e reposição do backup | Feito. O E2E da jornada completa pela api corre no CI (EN-09, #241); os testes da web e o E2E no browser são do Sprint C |
| 11. CI/CD pipeline | [`ci.yml`](../.github/workflows/ci.yml) (audit, lint, build, testes, imagens) e [`deploy.yml`](../.github/workflows/deploy.yml) (deploy automático com smoke test e rollback): [deploy.md](sprint-b/deploy.md), [ADR-008](adr/ADR-008-deployment-e-ci-cd.md) | Feito |
| 12. Structured logging, health checks, and initial metrics | Logs em JSON com correlation ID, `/health` e `/metrics` na api e no worker ([observabilidade.md](sprint-b/observabilidade.md)) | Feito; sem dashboard (Sprint C) |
| 13. Demonstration of at least one failure condition | Modelo em baixo e email em baixo ([modo-degradado.md](sprint-b/modo-degradado.md)); catálogo de espaços em baixo, com o simulador ([espacos.md](sprint-b/espacos.md)); backups com reposição testada ([backup.md](sprint-b/backup.md)) | Feito |
| 14. Updated backlog and architecture documentation | [09](sprint-a/09-product-backlog.md) (secção «Resultado do Sprint B»), [05](sprint-a/05-architecture-and-technology.md) (secção «O que mudou no Sprint B») e os [ADRs](adr/README.md) | Feito (SB-02, #222) |

## Regras

- Cada documento indica no topo o seu **estado**: `Por preencher`, `Rascunho`, `Em revisão`, `Aprovado`, `Aceite` (acordos e decisões da equipa, como a governança e os ADRs) ou `Concluído` (entregue no fim de um sprint).
- As secções a preencher estão assinaladas com `<!-- A preencher -->`.
- O que for suposição e não evidência fica identificado como tal.
