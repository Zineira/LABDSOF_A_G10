# Arquitetura e tecnologia

**Estado:** Concluído · **Responsável:** Nuno Oliveira · **Última revisão:** 2026-12-06

> Parte do que existe no [walking skeleton](13-walking-skeleton.md) (web Next.js, API NestJS com Prisma, worker com o assistente e Ollama) e da decisão de segurança FB-01 ([doc 12](12-security-and-privacy.md), [ADR-009](../adr/ADR-009-sem-catalogo-e-confirmacao-no-balcao.md)): os membros nunca veem objetos encontrados nem sugestões; só o vigilante as vê e confirma a posse no balcão. Revisto no fim do Sprint B (SB-02): o que já está na `main` deixou de ter a marca **Sprint B**; o que fica para depois está marcado como **Sprint C**. A 2026-12-06 já não há nada do Sprint B em review: os PRs do sprint entraram todos na `main`. O que mudou face ao desenho do Sprint A está em [O que mudou no Sprint B](#o-que-mudou-no-sprint-b).

## Contexto do sistema

```mermaid
flowchart LR
    member["👤 Membro da comunidade<br/>Regista a perda (assistente ou formulário)<br/>e recebe o aviso para ir ao balcão"]
    guard["👤 Quem guarda os objetos<br/>(vigilante ou funcionário)<br/>Regista objetos encontrados, vê sugestões,<br/>confirma a posse e entrega"]
    admin["👤 Administrador<br/>Papéis, prazos, categorias, auditoria"]

    system["Lost&Found<br/>Achados e perdidos do campus"]

    login["Login simulado<br/>(no lugar do SSO do ISEP)"]
    spaces["Catálogo de espaços do ISEP<br/>(simulador)"]
    llm["Modelo de linguagem local<br/>Ollama, qwen2.5:3b"]
    email["Serviço de email<br/>(SMTP)"]

    member --> system
    guard --> system
    admin --> system
    system -- "identifica o utilizador e o papel" --> login
    system -- "obtém edifícios e salas" --> spaces
    system -- "conversa do assistente e comparação de descrições" --> llm
    system -- "envia avisos sem detalhes do objeto encontrado" --> email
```

| Elemento | Tipo | Papel |
|---|---|---|
| Membro da comunidade | Pessoa | Regista a perda pelo assistente ou pelo formulário. Recebe um aviso sem detalhes para ir ao balcão. Nunca vê objetos encontrados |
| Quem guarda os objetos (vigilante) | Pessoa | Vigilante ou funcionário que já guarda os achados (Blocos B e H, portaria). No texto chamamos-lhe «vigilante». Regista objetos, vê as sugestões, faz as perguntas sobre os detalhes privados, confirma a identidade e entrega |
| Administrador | Pessoa | Gere papéis, prazos de retenção e categorias. Consulta a auditoria |
| Login simulado | Simulado | Identifica o utilizador e o papel, preparado para trocar pelo SSO do ISEP ([ADR-007](../adr/ADR-007-autenticacao.md)) |
| Catálogo de espaços | Simulado | Lista de edifícios e salas, para normalizar o local. É a integração externa pedida em 6.5 ([ADR-006](../adr/ADR-006-integracao-externa.md)) |
| Serviço de email | SMTP. Em desenvolvimento, no CI e na demo é o Mailpit (EN-15); em produção, um fornecedor real (referência nos [custos](07-operating-costs.md): Brevo, plano gratuito) | Envia os avisos ao membro, sem detalhes do objeto encontrado; o aviso diz a que perda se refere, numa linha até 80 caracteres (US-17, US-36) |
| Modelo de linguagem | Local (container) | Corre na própria máquina, por isso nenhum texto sai do sistema ([ADR-001](../adr/ADR-001-modelo-de-linguagem-local.md)) |

Fonte em PlantUML: [`05-system-context.puml`](../diagrams/05-system-context.puml).

## Containers e componentes

```mermaid
flowchart TB
    user["👤 Membro / Vigilante / Admin"]

    subgraph lf["Lost&Found (Docker Compose)"]
        web["web<br/>Next.js 16, React 19<br/>Páginas e server actions"]
        api["api<br/>NestJS 12 + Prisma 7<br/>Perdas, objetos, confirmações no balcão,<br/>notificações, auditoria, login"]
        worker["worker<br/>NestJS 12<br/>Assistente de conversa<br/>Correspondência"]
        db[("PostgreSQL 18<br/>schema cases | schema matching")]
        mq[["RabbitMQ<br/>eventos de domínio"]]
        ollama["ollama<br/>qwen2.5:3b"]
    end

    spaces["Simulador do catálogo de espaços"]

    user -->|HTTPS| web
    web -->|"HTTP, só do servidor Next.js"| api
    api -->|SQL| db
    api -->|"POST /chat"| worker
    worker -->|HTTP| ollama
    api -->|"publica eventos (outbox)"| mq
    mq -->|consome| worker
    worker -->|"publica MatchSuggested"| mq
    mq -->|consome| api
    worker -->|"SQL (só schema matching)"| db
    api -->|HTTP| spaces
```

Fonte em PlantUML: [`05-containers.puml`](../diagrams/05-containers.puml).

| Componente | Responsabilidade | Dados que detém | Comunica com |
|---|---|---|---|
| web | Páginas do membro (assistente, formulário, estado do registo), do vigilante (objetos, sugestões, confirmação no balcão) e do admin. Só o servidor Next.js chama a API; o browser nunca fala com ela | Nenhuns (o cookie de sessão é `HttpOnly`) | api |
| api | Regras de negócio dos casos: registos de perda, objetos encontrados, pedidos de detalhes, confirmações no balcão e entregas, notificações, auditoria, login simulado e autorização por papel | Schema `cases`: utilizadores, perdas, objetos (com os detalhes privados), confirmações, notificações, auditoria | web, worker, PostgreSQL, RabbitMQ, catálogo de espaços |
| worker | Conduz a conversa do assistente. Quando chega uma perda ou um objeto, atualiza a projeção, escolhe candidatos por regras, pontua-os com o modelo (ou só por regras, se o modelo falhar) e publica `MatchSuggested` | Schema `matching`: projeção só com os campos públicos (categoria, descrição, local, data), os candidatos e os eventos já processados. Liga-se com o utilizador `matching_worker`, que não tem acesso a `cases` (EN-14). As sugestões publicadas ficam na api, onde o vigilante as valida | api, Ollama, RabbitMQ, PostgreSQL (só `matching`) |
| ollama | Corre o modelo de linguagem localmente | O modelo descarregado | worker |
| PostgreSQL | Persistência, um schema por componente ([ADR-004](../adr/ADR-004-base-de-dados.md)) | | api, worker |
| RabbitMQ | Entrega dos eventos entre a api e o worker ([ADR-005](../adr/ADR-005-comunicacao-assincrona.md)) | Filas e dead-letter | api, worker |

### Fronteiras

São dois componentes de backend com deploy independente, como pede o enunciado (6.2) ([ADR-002](../adr/ADR-002-fronteiras-do-backend.md)):

- **api (casos).** Tudo o que tem regras de negócio, dados pessoais e decisões humanas. A identidade dos membros e os detalhes privados (`PrivateDetails`) dos objetos encontrados só existem aqui.
- **worker (IA).** Tudo o que usa o modelo: a conversa e a correspondência. É lento (1 a 6 s por mensagem no CPU), pode falhar e escala de forma diferente da api.

Porque assim:

- **Coesão.** O worker junta o que depende do modelo; a api junta o que depende de pessoas. Mudar o modelo ou os prompts não mexe nas regras dos casos.
- **Acoplamento baixo.** A conversa é uma chamada HTTP sem estado (o rascunho vai e volta em cada mensagem). A correspondência é por eventos, por isso a api não espera pelo worker.
- **Segurança.** O worker nunca recebe os detalhes privados nem os dados pessoais (US-15, T-05). Se o modelo for manipulado por prompt injection, não tem acesso a nada que valha a pena (T-06).
- **Deploy.** Cada um tem a sua imagem e o seu health check. Se o worker cair, o formulário e o balcão continuam a funcionar.

## Comunicação

| Evento / chamada | Produtor | Consumidor | Síncrono ou assíncrono |
|---|---|---|---|
| `POST /chat` (mensagem e rascunho) | api | worker | Síncrono, HTTP, timeout de 90 s |
| `LostItemReported` | api | worker | Assíncrono, RabbitMQ |
| `FoundItemRegistered` | api | worker | Assíncrono, RabbitMQ |
| `MatchSuggested` | worker | api (fila do vigilante) | Assíncrono, RabbitMQ |
| `SuggestionValidated` (com o código do caso e o local de entrega) | api (F4, quando o vigilante valida) | api (F5: aviso na aplicação e email ao dono) | Assíncrono, RabbitMQ |
| `ClaimDecided` (aprovada, entregue ou rejeitada no balcão) | api | api (notificações e auditoria, Sprint C). As sugestões fecham-se na própria entrega, na mesma transação ([balcão](../sprint-b/06-balcao-confirmar-posse-e-entregar.md)) | Assíncrono, RabbitMQ |
| Edifícios e salas | catálogo de espaços | api | Síncrono, HTTP, com cache |

Os eventos levam só identificadores e campos públicos. Nunca levam os detalhes privados. Os esquemas JSON de cada evento estão em [`code/contracts/events`](../../code/contracts/events) e o formato comum em [02-publicar-e-consumir-eventos.md](../sprint-b/02-publicar-e-consumir-eventos.md).

## API (esboço)

O contrato completo, com os pedidos, as respostas e os erros de cada operação, está em [`code/contracts/openapi/api.yaml`](../../code/contracts/openapi/api.yaml) (EN-07). Esta tabela é o resumo.

O que já está na `main` está marcado com ✓; o resto é para o Sprint C.

| Método | Endpoint | Componente | Descrição | Quem pode chamar |
|---|---|---|---|---|
| `POST` | `/chat` ✓ | api → worker | Uma mensagem do assistente; no fim grava a perda | Membro |
| `POST` | `/lost-items` ✓ | api | Regista uma perda pelo formulário (US-31) | Membro |
| `GET` | `/lost-items/:id` ✓ | api | Estado da perda. Ao membro só mostra o estado e o aviso, nunca o objeto. O vigilante recebe a vista sem nome nem email do dono (US-12) | Dono da perda, vigilante |
| `PATCH` | `/lost-items/:id` | api | Cancela ou acrescenta informação (Sprint C) | Dono da perda |
| `GET` | `/me/lost-items` ✓ | api | As perdas do próprio | Membro |
| `GET` | `/drop-off-points` ✓ | api | Onde entregar um objeto encontrado (US-32) | Qualquer pessoa, sem login |
| `POST` | `/found-items` ✓ | api | Regista um objeto em custódia | Vigilante |
| `GET` | `/found-items` ✓ | api | Inventário, com filtros (US-26) | Vigilante |
| `GET` | `/found-items/:id` ✓ | api | Um objeto em custódia, com os detalhes privados | Vigilante |
| `GET` | `/categories` ✓ | api | Categorias dos objetos (EN-12) | Vigilante |
| `GET` | `/spaces` ✓ | api | Edifícios e salas do catálogo de espaços, com cache (US-30) | Qualquer pessoa |
| `GET` | `/match-suggestions` ✓ | api | Sugestões por rever, com a explicação | Vigilante |
| `POST` | `/match-suggestions/:id/validate` ✓ | api | Valida a sugestão: gera o código do caso, a perda passa a «Possível correspondência» e sai o aviso ao dono (US-14, US-17) | Vigilante |
| `POST` | `/match-suggestions/:id/reject` ✓ | api | Rejeita uma sugestão («não corresponde»); o motivo é obrigatório e responde 204 (US-14) | Vigilante |
| `GET` | `/cases/:caseCode` ✓ | api | Abre o caso no balcão a partir do código que vem no aviso (US-20) | Vigilante |
| `GET` | `/cases/without-notice/:foundItemId` ✓ | api | Abre o caso sem aviso, a partir de um objeto do inventário (US-20) | Vigilante |
| `POST` | `/lost-items/:id/details-requests` | api | Pede mais detalhes ao dono, sem lhe mostrar o objeto (US-33, Sprint C) | Vigilante |
| `POST` | `/desk-confirmations` ✓ | api | Regista a decisão sobre a posse: aprovada, com a forma como se confirmou a identidade, ou rejeitada, com motivo. As respostas às perguntas não se guardam. Com aviso, pelo código do caso; sem aviso, pelo objeto do inventário (US-21, [balcão](../sprint-b/06-balcao-confirmar-posse-e-entregar.md)) | Vigilante |
| `POST` | `/desk-confirmations/:id/handover` ✓ | api | Regista a entrega da posse aprovada: quem entregou e quando. Na mesma transação, o objeto passa a «Entregue» e fecham-se as sugestões e a perda, pelos serviços das fatias donas (US-24, [balcão](../sprint-b/06-balcao-confirmar-posse-e-entregar.md)) | Vigilante |
| `GET` | `/me/notifications` ✓ | api | Avisos do próprio, os mais recentes primeiro, com o mesmo texto do email: a perda a que se refere e nenhum detalhe do objeto encontrado (US-18, US-36) | Membro |
| `GET` | `/me/notifications/unread-count` ✓ | api | Número de avisos por ler (US-18) | Membro |
| `POST` | `/me/notifications/:id/read` ✓ | api | Abre um aviso e marca-o como lido; 403 se for de outra pessoa (US-18) | Dono do aviso |
| `GET` | `/me/notification-preferences` ✓ | api | Como o próprio quer ser avisado: `{ email: true }` por email e na aplicação, `false` só na aplicação (US-19) | Membro |
| `PUT` | `/me/notification-preferences` ✓ | api | Muda a preferência; o aviso na aplicação sai sempre (US-19) | Membro |
| `GET` | `/auth/test-users` ✓ | api | Utilizadores de teste para o login simulado, só com `MOCK_LOGIN_ENABLED` | Qualquer pessoa |
| `POST` | `/auth/mock-login` ✓ | api | Login simulado, só com `MOCK_LOGIN_ENABLED` | Qualquer pessoa |
| `GET` | `/audit` | api | Registo de auditoria (Sprint C) | Administrador |
| `GET` | `/auth/me` ✓ | api | Quem tem a sessão e com que papel | Autenticado |
| `GET` | `/health` ✓ | api, worker | Health check | Infraestrutura |
| `GET` | `/metrics` ✓ | api, worker | Métricas Prometheus (EN-06, [10-logs-health-checks-e-metricas.md](../sprint-b/10-logs-health-checks-e-metricas.md)) | Infraestrutura |

## Workflow assíncrono

**Workflow:** correspondência entre perdas e objetos encontrados.

**Porque é assíncrono:** pontuar candidatos com o modelo local demora segundos por par e o modelo pode estar em baixo. Quem regista a perda ou o objeto não deve ficar à espera disso.

Passos:

1. A api grava a perda (ou o objeto) e, na mesma transação, o evento na tabela outbox.
2. Um publicador lê o outbox e publica no RabbitMQ.
3. O worker consome, atualiza a sua projeção (só campos públicos) e escolhe candidatos por regras: categoria, local (normalizado pelo catálogo de espaços) e janela de datas. Um local marcado como aproximado (só o edifício ou vários espaços, US-30) conta com menos peso (US-13).
4. O worker pontua os candidatos com o modelo, comparando só as descrições (incluindo o que o dono acrescentou na pergunta dos detalhes, mas nunca os `PrivateDetails` do objeto encontrado), e guarda a explicação. Sem modelo, usa só a pontuação por regras.
5. Acima do limiar, publica `MatchSuggested`.
6. A api põe a sugestão na fila do vigilante. A perda continua «Aberto» até o vigilante validar a sugestão (`POST /match-suggestions/:id/validate`); só aí passa a «Possível correspondência» e sai o aviso ao dono, com o código do caso. Assim o estado nunca revela ao membro que há algo parecido em custódia (US-14, FB-01, T-19).

| Situação | Tratamento |
|---|---|
| Falha temporária (retries) | 3 novas tentativas com espera crescente (5 s, 30 s, 2 min). O outbox garante que nenhum evento se perde se o broker estiver em baixo |
| Evento duplicado | Cada evento tem um `eventId`. O worker e a api guardam os já processados e ignoram repetidos. Uma sugestão é única por par (perda, objeto) |
| Mensagem inválida ou que falha sempre | Vai para a dead-letter queue depois das tentativas, com alerta nos logs. Não bloqueia as outras |
| Consistência eventual (o que o utilizador vê entretanto) | O membro vê «Registo aberto». O vigilante vê o objeto no inventário e a sugestão aparece quando o worker acabar. Se o worker estiver em baixo, o vigilante pode procurar no inventário à mão |

## Integrações externas

| Sistema | Real ou simulado | Para que serve | Se estiver indisponível | Se os dados vierem atrasados, incompletos ou inválidos |
|---|---|---|---|---|
| Catálogo de espaços do ISEP | Simulado (container com dados de edifícios e salas) | Normalizar o local da perda e do objeto, para comparar locais | A api usa a última cópia em cache; o local fica como texto livre e a correspondência por local pesa menos | Salas desconhecidas ficam como texto livre; respostas que não respeitam o esquema são rejeitadas e registadas |
| Modelo de linguagem (Ollama) | Real, local | Conversa do assistente e comparação de descrições | O assistente usa perguntas fixas (já existe); a correspondência usa só regras | Saída obrigada a um esquema JSON; valores que não estão na mensagem da pessoa são rejeitados (já existe) |
| Serviço de email | Real (SMTP) | Avisos ao membro (US-17) | O aviso fica em fila com retries e continua visível na aplicação | Endereço inválido: marcado como falhado e registado |
| SSO do ISEP | Simulado (login com flag) | Identidade e papel | Não se aplica no MVP | Não se aplica no MVP |

## Tecnologia

| Camada | Escolha | Justificação | ADR |
|---|---|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript | O browser só fala com o servidor Next.js, que chama a API. Assim a API não fica exposta e o token fica num cookie `HttpOnly` | [ADR-003](../adr/ADR-003-cliente-e-stack.md) |
| Backend | NestJS 12, TypeScript, nos dois componentes | Mesma linguagem em todo o lado; módulos, injeção de dependências e validação com `class-validator` | [ADR-002](../adr/ADR-002-fronteiras-do-backend.md), [ADR-003](../adr/ADR-003-cliente-e-stack.md) |
| Base de dados | PostgreSQL 18 com Prisma 7, um schema por componente | Dados relacionais com transações (outbox); Prisma dá migrações versionadas | [ADR-004](../adr/ADR-004-base-de-dados.md) |
| Message broker | RabbitMQ, com outbox e consumidores idempotentes | Retries, dead-letter e confirmação de entrega já incluídos | [ADR-005](../adr/ADR-005-comunicacao-assincrona.md) |
| LLM | Ollama com `qwen2.5:3b`, local | Nenhum texto sai da máquina e não há custo por pedido | [ADR-001](../adr/ADR-001-modelo-de-linguagem-local.md) |
| CI/CD | GitHub Actions: lint, build, testes unitários e de integração, imagens e smoke test em containers | Já está a correr em cada PR | [ADR-008](../adr/ADR-008-deployment-e-ci-cd.md) |
| Deployment | Docker Compose num único servidor (referência: Hetzner CX33, 8 GB) | Um comando arranca tudo; 8 GB chegam para o modelo local | [ADR-008](../adr/ADR-008-deployment-e-ci-cd.md) |

## Deployment

```mermaid
flowchart LR
    browser["Browser"] -->|":3000"| web
    subgraph host["Máquina (Docker Compose)"]
        web["web"]
        api["api :3001"]
        worker["worker :3002"]
        ollama["ollama :11434"]
        db[("db")]
        mq[["rabbitmq"]]
        spaces["spaces-sim"]
        mail["mailpit"]
        backup["db-backup"]
        prom["prometheus"]
        graf["grafana"]
        migrate["migrate (corre e termina)"]
        migrateWorker["migrate-worker (corre e termina)"]
        pull["ollama-pull (corre e termina)"]
    end
    web --> api --> db
    api --> worker --> ollama
    worker -->|"só schema matching"| db
    api --> mq --> worker
    api --> spaces
    api --> mail
    backup -.-> db
    graf --> prom
    prom -->|"/metrics"| api
    prom -->|"/metrics"| worker
    migrate -.-> db
    migrateWorker -.-> db
    pull -.-> ollama
```

Fonte em PlantUML: [`05-deployment.puml`](../diagrams/05-deployment.puml).

Só a web fica exposta. A api, o worker, o Ollama e a base de dados só são acessíveis a partir da própria máquina. Em local e no CI, a web é servida em HTTP na porta 3000. No servidor de demo fica atrás de um proxy reverso com TLS, o Caddy (HTTPS e cookies `Secure`, [ADR-007](../adr/ADR-007-autenticacao.md)), com deploy automático da `main` (EN-03); o proxy ainda não aparece no diagrama ([deploy](../sprint-b/11-deploy-no-servidor-de-demo.md)).

| Container | Imagem / origem | Ambiente | Configuração e segredos |
|---|---|---|---|
| web | Construída de `code/apps/web` | Compose (local e CI) | URL da API; corre como `node` |
| api | Construída de `code/apps/api` | Compose (local e CI) | `DATABASE_URL`, `WORKER_URL`, `RABBITMQ_URL`, `SMTP_URL`, `SPACES_URL`; `MOCK_LOGIN_ENABLED` só em demonstração |
| worker | Construída de `code/apps/worker` | Compose (local e CI, sem Ollama no CI) | `OLLAMA_URL`, `OLLAMA_MODEL`, `OLLAMA_TIMEOUT_MS`, `RABBITMQ_URL`; `DATABASE_URL` com o utilizador `matching_worker` (EN-14) |
| migrate | Fase de build da imagem da api | Compose | `DATABASE_URL`; aplica as migrações de `cases` e termina |
| migrate-worker | Fase de build da imagem do worker (EN-14) | Compose | Aplica as migrações de `matching`, cria ou atualiza o utilizador `matching_worker` com `MATCHING_DB_PASSWORD` e termina |
| db | `postgres:18-alpine` | Compose | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` no `.env` (fora do git) |
| ollama, ollama-pull | `ollama/ollama:0.40.12` | Compose (só local) | `OLLAMA_MODEL` |
| rabbitmq | `rabbitmq:4.3.8-management-alpine` | Compose | Credenciais no `.env` |
| spaces-sim | `node:24-alpine` com o simulador do repositório | Compose | Ficheiro de dados das salas ([05-integracao-catalogo-de-espacos.md](../sprint-b/05-integracao-catalogo-de-espacos.md)) |
| mailpit | `axllent/mailpit` | Compose (local, CI e demo) | Recebe o SMTP da api; interface em `:8025` só na própria máquina |
| prometheus, grafana | `prom/prometheus`, `grafana/grafana` | Compose (local, CI e demo) | Métricas e [dashboard](../sprint-b/10-logs-health-checks-e-metricas.md#dashboard) (EN-10), em `code/observability/`; interface em `:3003` só na própria máquina |
| db-backup | `postgres:18-alpine` | Compose | Backup periódico da base de dados para um volume ([12-backup-e-reposicao-da-bd.md](../sprint-b/12-backup-e-reposicao-da-bd.md)) |

## Modo degradado

| Falha | O que continua a funcionar | O que a pessoa vê |
|---|---|---|
| Ollama em baixo ou modelo por descarregar | O assistente faz perguntas fixas e grava a perda. A correspondência usa só regras e a sugestão chega ao vigilante marcada «sem IA» | «A IA não está disponível de momento: o assistente faz perguntas fixas.» |
| Worker em baixo | O formulário, o inventário do vigilante e o balcão. Os eventos ficam no outbox e na fila até o worker voltar | O assistente mostra um erro que aponta para o formulário. O vigilante não recebe sugestões novas e procura no inventário |
| RabbitMQ em baixo | Tudo o que é síncrono. Os eventos acumulam-se no outbox | Nada muda para o membro; as sugestões chegam mais tarde |
| Catálogo de espaços em baixo | Tudo, com o local em cache ou em texto livre | Nada muda |
| Base de dados em baixo | Nada que grave dados | `GET /health` responde 503 e a web mostra uma página de erro |
| Servidor de email em baixo | Tudo. O aviso fica na aplicação (US-18) e o email volta a ser tentado | O membro vê o aviso na aplicação; o email chega mais tarde |

A demonstração reproduzível destas falhas é a EN-08 (`docs/sprint-b/13-app-sem-ia.md`); a do Sprint C, com mais falhas, é a EN-19.

## O que mudou no Sprint B

| Mudança | Porquê | Onde |
|---|---|---|
| O worker passou a ter base de dados própria (schema `matching`, utilizador `matching_worker`) | O desenho já o previa, mas no skeleton o worker não tinha base de dados e a projeção ficava em memória, perdida a cada reinício | EN-14, [ADR-004](../adr/ADR-004-base-de-dados.md), [03-convencoes-da-base-de-dados.md](../sprint-b/03-convencoes-da-base-de-dados.md#base-de-dados-do-worker) |
| O evento `SuggestionValidated`, que estava no plano das fatias mas faltava neste documento, é consumido pelas notificações (F5) e não pelo worker | O aviso ao dono só pode sair depois de o vigilante validar (FB-01); assim a F4 e a F5 não dependem uma da outra | US-14, US-17 |
| Uma só sugestão validada por objeto encontrado, garantida por um índice único parcial na base de dados | Dois vigilantes podiam validar ao mesmo tempo e chamar duas pessoas ao balcão pelo mesmo objeto | US-14 |
| O email passa pelo Mailpit fora de produção | Testar e demonstrar avisos sem enviar emails reais, e desligá-lo na demo de falha | EN-15 |
| Backup da base de dados no Compose | Antecipado do Sprint C, com reposição testada | EN-11 |
| Contratos validados no CI: o OpenAPI com `x-status` por operação e testes que garantem que o que está implementado é o que está no contrato | As outras fatias integram contra o contrato; o CI falha se uma operação marcada como implementada não tiver teste ou não existir | EN-07 |
| O balcão usa o dono e o estado da perda através de interfaces da F1 | O F3 não acede às tabelas do F1 (regra 4 das fatias) | EN-21 |

## O que mudou no Sprint C

O Sprint C não mudou os componentes nem a forma como comunicam. Acrescentou a auditoria (US-03), as fotos dos objetos ([ADR-010](../adr/ADR-010-fotos-na-base-de-dados.md)), os limites contra abuso (US-23), a retenção (US-25), a proteção do servidor da demo e o dashboard de operação. O que mudou e porquê, e o estado de cada ADR, estão em [Evolução da arquitetura](../sprint-c/evolucao-da-arquitetura.md).
