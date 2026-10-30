# Como correr o projeto

**Estado:** Rascunho · **Responsável:** Francisco Leal · **Última revisão:** 2026-10-30

Guia passo a passo para pôr o Lost&Found a correr no teu computador, mesmo que nunca tenhas mexido no projeto. Os comandos correm todos num terminal, a partir da pasta `code/` do repositório, salvo indicação em contrário.

Os comandos são para bash ou zsh: o Terminal no Linux e no macOS. No Windows, usa o [WSL](https://learn.microsoft.com/windows/wsl/install) (recomendado) ou o Git Bash, não o PowerShell nem a Linha de Comandos.

Há duas formas de correr:

- **[Opção A: tudo em Docker](#4-opção-a-tudo-em-docker).** Para ver a aplicação a funcionar sem instalar Node.js.
- **[Opção B: desenvolvimento](#5-opção-b-desenvolvimento).** Para mexer no código. A base de dados corre em Docker e a API e a web correm diretamente no teu computador, com recarregamento automático.

**Índice**

1. [O que tens de instalar](#1-o-que-tens-de-instalar)
2. [Obter o código](#2-obter-o-código)
3. [Configurar o `.env`](#3-configurar-o-env)
4. [Opção A: tudo em Docker](#4-opção-a-tudo-em-docker)
5. [Opção B: desenvolvimento](#5-opção-b-desenvolvimento)
6. [Confirmar que funciona](#6-confirmar-que-funciona)
7. [Testes e verificações](#7-testes-e-verificações)
8. [Tarefas do dia a dia](#8-tarefas-do-dia-a-dia)
9. [Parar tudo](#9-parar-tudo)
10. [Problemas comuns](#10-problemas-comuns)

## 1. O que tens de instalar

| Ferramenta | Versão | Para quê | Para confirmar | Precisas na opção |
|---|---|---|---|---|
| [Git](https://git-scm.com/downloads) | Qualquer recente | Obter o código | `git --version` | A e B |
| [Docker](https://docs.docker.com/get-docker/) com Docker Compose | Compose v2 | Base de dados e containers | `docker compose version` e `docker run --rm hello-world` (o segundo só funciona com o Docker a correr) | A e B |
| [Node.js](https://nodejs.org/en/download) | 24 (LTS) | Correr a API e a web | `node --version` (tem de começar por `v24`) | B |
| pnpm | 12 | Instalar dependências e correr scripts | `pnpm --version`, dentro da pasta `code/`, depois da [secção 2](#2-obter-o-código) (deve dar `12.16.1`) | B |

Na página do Node.js, escolhe a versão 24 e não a mais recente. Em alternativa, usa um gestor de versões: `nvm install 24` ou `fnm install 24`.

O pnpm vem com o Node.js através do Corepack. Para o ativar, corre uma vez:

```bash
corepack enable
```

- O Corepack lê a versão certa do pnpm no `code/package.json`. Da primeira vez que usares o pnpm, pode perguntar se o pode descarregar: responde `Y`.
- Se der erro de permissões, corre `sudo corepack enable`.
- Se aparecer `corepack: command not found` (acontece a partir do Node.js 25), corre `npm install -g corepack` e depois `corepack enable`.

## 2. Obter o código

```bash
git clone https://github.com/Zineira/LABDSOF_A_G10.git
cd LABDSOF_A_G10/code
```

Na raiz do repositório ficam só o README, a documentação (`docs/`) e o CI (`.github/`). O código está todo na pasta `code/`, que tem o workspace pnpm, o Docker Compose e duas aplicações:

| Pasta | O que é | Tecnologia |
|---|---|---|
| `code/apps/web` | Aplicação web (o que o utilizador vê) | Next.js |
| `code/apps/api` | API (regras e acesso à base de dados) | NestJS e Prisma |

A base de dados é PostgreSQL e corre num container Docker. A explicação de como as peças se ligam está no [walking skeleton](sprint-a/13-walking-skeleton.md).

## 3. Configurar o `.env`

O `.env` guarda as credenciais da base de dados e fica na pasta `code/`. Nunca vai para o git; o repositório só tem o modelo `code/.env.example`.

```bash
cp .env.example .env
```

Abre o `.env` e troca `mudar-esta-password` por uma password tua **nos dois sítios onde aparece**: `POSTGRES_PASSWORD` e `DATABASE_URL`. Usa só letras e números, porque outros caracteres estragam o URL de ligação. Para gerar uma:

```bash
openssl rand -hex 16
```

Só precisas de fazer isto uma vez.

## 4. Opção A: tudo em Docker

```bash
docker compose up --build -d   # constrói as imagens e arranca tudo em segundo plano
docker compose ps              # mostra o estado dos containers
```

Da primeira vez demora alguns minutos, porque constrói as imagens. O `docker compose up` arranca os serviços por esta ordem e cada um espera pelo anterior:

1. `db` arranca o PostgreSQL.
2. `migrate` cria as tabelas e termina. Por isso não aparece no `docker compose ps`.
3. `api` arranca em <http://localhost:3001>.
4. `web` arranca em <http://localhost:3000>.

Quando o `docker compose ps` mostrar `api` como `(healthy)` e `web` como `Up`, abre <http://localhost:3000>. Para ver os logs, usa `docker compose logs -f` (`Ctrl+C` sai dos logs sem parar os containers). Para parar, vê a [secção 9](#9-parar-tudo).

## 5. Opção B: desenvolvimento

Vais precisar de **três terminais**, todos na pasta `code/`.

**Terminal 1: preparar e arrancar a base de dados**

```bash
pnpm install                                   # instala as dependências
pnpm --filter api exec prisma generate         # gera o cliente da base de dados
docker compose up -d --wait db                 # arranca o PostgreSQL em localhost:5432 e espera que esteja pronto
pnpm --filter api exec prisma migrate deploy   # cria as tabelas
```

O `--filter api` corre o comando dentro de `code/apps/api`, e o `--filter web` dentro de `code/apps/web`. O `--wait` é importante: sem ele, o comando seguinte pode correr antes de o PostgreSQL estar pronto e falhar com `P1001: Can't reach database server`.

**Terminal 2: API**

```bash
pnpm --filter api start:dev
```

Está pronta quando aparecer `Nest application successfully started`. Fica em <http://localhost:3001> e reinicia sozinha quando alteras o código.

**Terminal 3: aplicação web**

```bash
pnpm --filter web dev
```

Está pronta quando aparecer `Ready`. Abre <http://localhost:3000>; a página atualiza-se sozinha quando alteras o código.

Da próxima vez basta `docker compose up -d --wait db` no terminal 1 e os comandos dos terminais 2 e 3. O resto só volta a ser preciso nas situações da [secção 8](#8-tarefas-do-dia-a-dia).

## 6. Confirmar que funciona

**No browser:** abre <http://localhost:3000>, escreve a descrição de um objeto e carrega em **Registar perda**. Deves ver a página "Registo de perda criado" com a descrição, a data e o identificador.

**No terminal**, com a API a correr:

```bash
# Estado da API e da base de dados: deve responder {"status":"ok","database":"up"}
curl http://localhost:3001/health

# Criar um registo: a resposta traz o "id"
curl -X POST http://localhost:3001/lost-items \
  -H 'Content-Type: application/json' \
  -d '{"description":"Chaves do carro com porta-chaves azul"}'

# Ler o registo (troca <id> pelo id da resposta anterior)
curl http://localhost:3001/lost-items/<id>
```

**Na base de dados:**

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Dentro do `psql`, corre `SELECT * FROM lost_item_reports;` e depois `\q` para sair.

## 7. Testes e verificações

São os passos principais do job de testes do CI, que corre em cada pull request. Convém correrem sem erros antes de abrires um PR.

O CI também instala as dependências com `pnpm install --frozen-lockfile`, por isso o `code/pnpm-lock.yaml` tem de ir no commit. Tem ainda um segundo job, que constrói as imagens e arranca tudo em Docker; para o reproduzir localmente, corre a [opção A](#4-opção-a-tudo-em-docker).

```bash
pnpm lint        # análise do código (API e web)
pnpm build       # compila a API e a web
pnpm test        # testes unitários
pnpm test:e2e    # testes de integração: precisam da base de dados a correr e das tabelas criadas (secção 5)
```

## 8. Tarefas do dia a dia

| Quando | O que correr |
|---|---|
| Depois de um `git pull` | `pnpm install`, `pnpm --filter api exec prisma generate` e `pnpm --filter api exec prisma migrate deploy` (não faz mal correr os três por precaução) |
| Para alterar o modelo de dados | Com a base de dados a correr, edita `code/apps/api/prisma/schema.prisma`. Depois corre `pnpm --filter api prisma:migrate --name descricao-curta`, que cria e aplica uma migração em `code/apps/api/prisma/migrations/` (tem de ir no commit). Por fim corre `pnpm --filter api exec prisma generate`, porque o Prisma 7 não atualiza o cliente sozinho |
| Para adicionar uma dependência | `pnpm --filter api add <pacote>` ou `pnpm --filter web add <pacote>` (com `-D` se for só para desenvolvimento) |
| Para apagar os dados e começar do zero | `docker compose down -v`, `docker compose up -d --wait db` e `pnpm --filter api exec prisma migrate deploy` |

## 9. Parar tudo

| O que parar | Como |
|---|---|
| API e web (opção B) | `Ctrl+C` no terminal de cada uma |
| Containers, guardando os dados | `docker compose stop` |
| Containers, apagando-os mas guardando os dados | `docker compose down` |
| Containers e dados | `docker compose down -v` (**apaga a base de dados**) |

## 10. Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| `no configuration file provided: not found` ao correr `docker compose`, ou `Command "lint" not found` (ou outro script) ao correr `pnpm` | Estás na raiz do repositório e não na pasta `code/` | `cd code` e repete o comando |
| `copiar .env.example para .env` ao correr `docker compose` | Não existe `code/.env` | [Secção 3](#3-configurar-o-env) |
| `Cannot connect to the Docker daemon` | O Docker não está a correr | Abre o Docker Desktop (Windows e macOS) ou corre `sudo systemctl start docker` (Linux) |
| `permission denied while trying to connect to the Docker daemon socket` | No Linux, o teu utilizador não está no grupo `docker` | `sudo usermod -aG docker $USER`, termina a sessão e volta a entrar |
| `pnpm: command not found` | O Corepack não está ativo | `corepack enable` ([secção 1](#1-o-que-tens-de-instalar)) |
| `corepack: command not found` | O Node.js 25 ou mais recente já não traz o Corepack | `npm install -g corepack` e depois `corepack enable`, ou instala o Node.js 24 |
| `Cannot find module '../generated/prisma/client.js'`, ou erros de TypeScript em campos novos do modelo | O cliente da base de dados não foi gerado ou está desatualizado | `pnpm --filter api exec prisma generate` |
| `port is already allocated`, `address already in use`, `EADDRINUSE` na porta 3001, ou o aviso `Port 3000 is in use ..., using available port ... instead` | Outro programa está a usar a porta (por exemplo, um PostgreSQL instalado no computador ou a opção A ainda a correr). Atenção: no último caso a web abre noutra porta, e em <http://localhost:3000> não vês o código que estás a editar | Para o outro programa ou corre `docker compose down`. Para ver quem usa a porta: `sudo lsof -i :5432` (Linux e macOS; troca a porta conforme o caso) |
| `P1001: Can't reach database server at localhost:5432`, `/health` responde 503, ou a API não consegue ligar-se à base de dados | A base de dados não está a correr ou ainda está a arrancar | `docker compose up -d --wait db` e repete o comando |
| `Authentication failed` ou `password authentication failed` | Mudaste a password no `.env` depois de a base de dados ter sido criada. O PostgreSQL só lê a password da primeira vez | `docker compose down -v` (apaga os dados) e repete a [secção 4](#4-opção-a-tudo-em-docker) ou a [secção 5](#5-opção-b-desenvolvimento), conforme a opção que usas |
| ``The table `lost_item_reports` does not exist in the current database`` (no terminal da API) ou `relation "lost_item_reports" does not exist` (no `psql`) | As tabelas não foram criadas | `pnpm --filter api exec prisma migrate deploy` |
| A web mostra "Não foi possível guardar o registo" | A API não está a correr ou deu erro | Vê o terminal da API e o `/health` |
| `ERR_PNPM_IGNORED_BUILDS` no `pnpm install` | Uma dependência nova quer correr scripts de instalação | Acrescenta-a a `allowBuilds` em `code/pnpm-workspace.yaml`, com `true` se o script for necessário e `false` se não for |
| O build Docker da API falha com `getaddrinfo EAI_AGAIN binaries.prisma.sh` | O DNS interno do Docker Desktop perde pedidos, e o build desiste ao fim de 5 segundos sem descarregar os binários do Prisma. Repetir não ajuda, e no CI do GitHub não acontece | Acrescenta `"dns": ["1.1.1.1", "8.8.8.8"]` à configuração do Docker Engine e reinicia o Docker. No Docker Desktop, é em Settings → Docker Engine → **Apply & restart**; no Linux, a configuração está em `~/.docker/daemon.json`. Os containers passam a usar estes servidores de DNS |
