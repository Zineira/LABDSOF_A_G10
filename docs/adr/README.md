# Architecture Decision Records

Cada decisão de arquitetura ou tecnologia importante fica registada num ficheiro `ADR-NNN-titulo-curto.md`, a partir do [template](template.md).

| ADR | Título | Estado | Data |
|---|---|---|---|
| [ADR-001](ADR-001-modelo-de-linguagem-local.md) | Modelo de linguagem local para o assistente | Aceite | 2026-10-30 |
| [ADR-002](ADR-002-fronteiras-do-backend.md) | Dois componentes de backend: API e worker de IA | Aceite | 2026-10-31 |
| [ADR-003](ADR-003-cliente-e-stack.md) | Aplicação web em Next.js e backend em NestJS | Aceite | 2026-10-31 |
| [ADR-004](ADR-004-base-de-dados.md) | PostgreSQL com Prisma, um schema por componente | Aceite (utilizador próprio da api no Sprint C) | 2026-10-31 |
| [ADR-005](ADR-005-comunicacao-assincrona.md) | Eventos em RabbitMQ, com outbox e consumidores idempotentes | Aceite (implementado no Sprint B, EN-04) | 2026-10-31 |
| [ADR-006](ADR-006-integracao-externa.md) | Simulador do catálogo de espaços do ISEP | Aceite (implementado no Sprint B, US-30) | 2026-10-31 |
| [ADR-007](ADR-007-autenticacao.md) | Login simulado preparado para o SSO do ISEP | Aceite (implementado no Sprint B, US-01) | 2026-10-31 |
| [ADR-008](ADR-008-deployment-e-ci-cd.md) | Docker Compose e GitHub Actions | Aceite (implementado no Sprint B: CI EN-02, deploy contínuo EN-03) | 2026-10-31 |
| [ADR-009](ADR-009-sem-catalogo-e-confirmacao-no-balcao.md) | Membros sem acesso a objetos encontrados e confirmação no balcão (FB-01) | Aceite | 2026-10-31 |
| [ADR-010](ADR-010-fotos-na-base-de-dados.md) | Fotos dos objetos guardadas na base de dados (US-08.2) | Proposto | 2026-12-31 |

## Decisões a registar no Sprint A

- [x] Fronteiras do backend: componentes independentes ou monólito modular (ADR-002)
- [x] Tipo de cliente (ADR-003)
- [x] Base de dados (ADR-004)
- [x] Comunicação assíncrona (ADR-005)
- [x] Fornecedor e modelo de IA (ADR-001)
- [x] Integração externa: sistema real ou simulador (ADR-006)
- [x] Autenticação e autorização (ADR-007)
- [x] Deployment e CI/CD (ADR-008)
