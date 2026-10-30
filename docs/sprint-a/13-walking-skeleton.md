# Walking skeleton

**Estado:** Rascunho · **Responsável:** Francisco Leal · **Última revisão:** 2026-10-30

## O que faz

Regista uma perda numa versão mínima da US-05: a pessoa escreve a descrição do objeto num formulário e o pedido atravessa todas as camadas até à base de dados. Depois, a página do registo volta a lê-lo pelo mesmo caminho.

```mermaid
flowchart LR
  B[Browser] -- "formulário" --> W["Aplicação web<br/>Next.js"]
  W -- "POST /lost-items<br/>GET /lost-items/:id" --> A["API<br/>NestJS"]
  A -- "SQL (Prisma)" --> DB[(PostgreSQL)]
  M["migrate<br/>Prisma Migrate"] -. "cria as tabelas antes de a API arrancar" .-> DB
```

| Componente | Pasta | Tecnologia | O que faz no skeleton |
|---|---|---|---|
| Aplicação web | [`code/apps/web`](../../code/apps/web) | Next.js 16 (App Router), React 19 | Formulário de registo e página do registo criado. Só o servidor Next.js chama a API; o browser nunca fala diretamente com ela |
| API | [`code/apps/api`](../../code/apps/api) | NestJS 12, Prisma 7 | Valida o pedido, grava e lê o registo, e expõe o health check |
| Base de dados | — | PostgreSQL 18 | Tabela `lost_item_reports` |
| Migrações | serviço `migrate` no [`code/docker-compose.yml`](../../code/docker-compose.yml) | Prisma Migrate | Aplica as migrações de [`code/apps/api/prisma/migrations`](../../code/apps/api/prisma/migrations) e termina |

| Método | Endpoint | Resposta |
|---|---|---|
| `POST` | `/lost-items` | 201 com o registo criado; 400 se a descrição estiver vazia ou tiver mais de 500 caracteres |
| `GET` | `/lost-items/:id` | 200 com o registo; 400 se o identificador não for um UUID; 404 se não existir |
| `GET` | `/health` | 200 se a base de dados responder; 503 se não responder |

A stack segue a proposta do [documento de segurança e privacidade](12-security-and-privacy.md) (Next.js, NestJS e PostgreSQL). Ainda não está registada em ADR: fica para a SA-08 (#25).

## Como correr

**Pré-requisitos:** Docker com Compose v2. Para correr em modo dev fora do Docker: Node.js 24 e pnpm 12.

Todos os comandos correm dentro da pasta `code/`, onde estão o workspace pnpm e o Docker Compose.

### Deploy em containers

```bash
cd code
cp .env.example .env   # e mudar a password
docker compose up --build
```

A aplicação fica em <http://localhost:3000>. A API (<http://localhost:3001/health>) e a base de dados só ficam acessíveis a partir da própria máquina.

### Dev

```bash
cd code
cp .env.example .env
pnpm install
pnpm --filter api exec prisma generate        # gera o cliente Prisma
docker compose up -d --wait db                # só a base de dados, à espera que fique pronta
pnpm --filter api exec prisma migrate deploy
pnpm --filter api start:dev                   # API em http://localhost:3001
pnpm --filter web dev                         # web em http://localhost:3000
```

### Testes

```bash
pnpm test        # unitários
pnpm test:e2e    # integração; precisa da base de dados a correr
```

### Configuração e secrets

- As credenciais ficam no `.env`, que não vai para o git. O [`.env.example`](../../code/.env.example) não tem valores reais (T-16 do [modelo de ameaças](12-security-and-privacy.md)).
- Os containers da API e da web correm com o utilizador `node`, não como root.
- No CI, a base de dados usa uma password própria, só para os testes.
