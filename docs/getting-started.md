# Como correr o projeto

**Estado:** Concluído · **Responsável:** Francisco Leal · **Última revisão:** 2026-11-01

Guia passo a passo para pôr o Lost&Found a correr no teu computador, mesmo que nunca tenhas mexido no projeto. Os comandos correm todos num terminal, a partir da pasta `code/` do repositório, salvo indicação em contrário.

Os comandos são para bash ou zsh: o Terminal no Linux e no macOS. No Windows, usa o [WSL](https://learn.microsoft.com/windows/wsl/install) (recomendado) ou o Git Bash, não o PowerShell nem a Linha de Comandos.

Há duas formas de correr:

- **[Opção A: tudo em Docker](#4-opção-a-tudo-em-docker).** Para ver a aplicação a funcionar sem instalar Node.js.
- **[Opção B: desenvolvimento](#5-opção-b-desenvolvimento).** Para mexer no código. A base de dados e o Ollama correm em Docker; a API, a web e o worker correm diretamente no teu computador, com recarregamento automático.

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
| [Docker](https://docs.docker.com/get-docker/) com Docker Compose | Compose v2 | Base de dados, modelo de linguagem (Ollama) e containers | `docker compose version` e `docker run --rm hello-world` (o segundo só funciona com o Docker a correr) | A e B |
| [Node.js](https://nodejs.org/en/download) | 24 (LTS) | Correr a API, a web e o worker | `node --version` (tem de começar por `v24`) | B |
| pnpm | 12 | Instalar dependências e correr scripts | `pnpm --version`, dentro da pasta `code/`, depois da [secção 2](#2-obter-o-código) (deve dar `12.16.1`) | B |

O assistente de conversa precisa de cerca de 11 GB de disco (a imagem do Ollama e o modelo de linguagem) e de cerca de 2,5 GB de RAM livre. No Docker Desktop para macOS e Linux, recomendamos pelo menos 4 GB de memória em Settings → Resources (é uma recomendação, não foi medida). No Windows com WSL 2, o limite de memória é o do WSL, definido no ficheiro `.wslconfig`. No Windows sem WSL 2 (Hyper-V), muda-se em Settings → Resources. Com 2 GB, o modelo não cabe e o assistente fica sempre nas perguntas fixas; com 8 GB, funciona (medido num PC com 16 GB).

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

Na raiz do repositório ficam só o README, a documentação (`docs/`) e o CI (`.github/`). O código está todo na pasta `code/`, que tem o workspace pnpm, o Docker Compose e três aplicações:

| Pasta | O que é | Tecnologia |
|---|---|---|
| `code/apps/web` | Aplicação web (o que o utilizador vê) | Next.js |
| `code/apps/api` | API (regras e acesso à base de dados) | NestJS e Prisma |
| `code/apps/worker` | Assistente de conversa: pergunta o que falta e usa um modelo de linguagem local | NestJS e Ollama |

A base de dados é PostgreSQL e corre num container Docker. O modelo de linguagem (por omissão `qwen2.5:3b`) corre no [Ollama](https://ollama.com), também em Docker. A explicação de como as peças se ligam está no [walking skeleton](sprint-a/13-walking-skeleton.md).

> **Experiência:** o assistente de conversa é uma proposta para testar, ainda não decidida pela equipa. A escolha do modelo está proposta no [ADR-001](adr/ADR-001-modelo-de-linguagem-local.md).

## 3. Configurar o `.env`

O `.env` guarda as credenciais da base de dados e o modelo de linguagem do assistente (`OLLAMA_MODEL`, por omissão `qwen2.5:3b`) e fica na pasta `code/`. Nunca vai para o git; o repositório só tem o modelo `code/.env.example`.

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

Da primeira vez demora alguns minutos (mais numa rede lenta), porque constrói as imagens e descarrega a imagem do Ollama (cerca de 3,4 GB) e o modelo de linguagem (cerca de 2 GB). O `docker compose up` arranca os serviços por esta ordem e cada um espera pelo anterior:

1. `db` arranca o PostgreSQL.
2. `migrate` cria as tabelas e termina. Por isso não aparece no `docker compose ps`.
3. `api` arranca em <http://localhost:3001>.
4. `web` arranca em <http://localhost:3000>.

Em paralelo:

1. `ollama` arranca o servidor do modelo de linguagem.
2. `ollama-pull` descarrega o modelo e termina. Da segunda vez em diante, só confirma que já o tem.
3. `worker` arranca o assistente em <http://localhost:3002>. Não espera pelo modelo: enquanto o modelo não estiver pronto, o assistente faz perguntas fixas.

Quando o `docker compose ps` mostrar `api` como `(healthy)` e `web` como `Up`, abre <http://localhost:3000>. Para saber se o modelo já está pronto, usa `curl http://localhost:3002/health`, que deve responder `"llm":"up"`. Para ver os logs, usa `docker compose logs -f` (`Ctrl+C` sai dos logs sem parar os containers). Para parar, vê a [secção 9](#9-parar-tudo).

## 5. Opção B: desenvolvimento

Vais precisar de **quatro terminais**, todos na pasta `code/`.

**Terminal 1: preparar e arrancar a base de dados e o modelo**

```bash
pnpm install                                   # instala as dependências
pnpm --filter api exec prisma generate         # gera o cliente da base de dados
docker compose up -d --wait db ollama          # arranca o PostgreSQL (localhost:5432) e o Ollama (localhost:11434)
pnpm --filter api exec prisma migrate deploy   # cria as tabelas
docker compose up ollama-pull                  # descarrega o modelo (cerca de 2 GB da primeira vez) e termina
```

Se já tiveres o Ollama instalado no computador, tem de estar parado, porque também usa a porta 11434.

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

**Terminal 4: assistente (worker)**

```bash
pnpm --filter worker start:dev
```

Está pronto quando aparecer `Nest application successfully started`. Fica em <http://localhost:3002>. Só é preciso para a página do assistente (<http://localhost:3000/chat>).

Da próxima vez basta `docker compose up -d --wait db ollama` no terminal 1 e os comandos dos terminais 2, 3 e 4. O resto só volta a ser preciso nas situações da [secção 8](#8-tarefas-do-dia-a-dia).

## 6. Confirmar que funciona

**No browser:** abre <http://localhost:3000>. Sem sessão, vais para a página de login: escolhe um utilizador de teste (o login simulado está ligado no `.env.example`, `MOCK_LOGIN_ENABLED=true`). Depois escreve a descrição de um objeto e carrega em **Registar perda**. Deves ver a página "Registo de perda criado" com a descrição, a data e o identificador.

**No assistente:** abre <http://localhost:3000/chat> e escreve, por exemplo, «perdi o meu casaco ontem à tarde» ou «encontrei umas chaves na biblioteca». O assistente pergunta o que falta (objeto, sala ou local, hora e detalhes) e, no fim, grava a perda em `lost_item_reports` ou o objeto encontrado em `found_item_reports`. Cada resposta demora alguns segundos, porque o modelo corre no processador. Os detalhes nunca são enviados ao modelo: ficam guardados tal como os escreveste.

**No terminal**, com a API a correr:

```bash
# Estado da API e da base de dados: deve responder {"status":"ok","database":"up"}
curl http://localhost:3001/health

# Entrar com o membro de teste: a resposta traz o "token". Sem ele, a API responde 401
TOKEN=$(curl -s -X POST http://localhost:3001/auth/mock-login \
  -H 'Content-Type: application/json' \
  -d '{"userId":"00000000-0000-4000-8000-000000000001"}' | jq -r .token)

# Criar um registo: a resposta traz o "id"
curl -X POST http://localhost:3001/lost-items \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"description":"Chaves do carro com porta-chaves azul"}'

# Ler o registo (troca <id> pelo id da resposta anterior)
curl -H "Authorization: Bearer $TOKEN" http://localhost:3001/lost-items/<id>

# Estado do worker e do modelo: deve responder {"status":"ok","llm":"up","model":"qwen2.5:3b"}
curl http://localhost:3002/health

# Primeira mensagem ao assistente: a resposta traz a pergunta seguinte ("reply") e o rascunho ("draft")
curl -X POST http://localhost:3001/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"message":"perdi o meu casaco ontem à tarde"}'

# Mensagem seguinte: reenvia o "draft" da resposta anterior tal como veio, incluindo o "asking"
# (o teu pode ser diferente deste)
curl -X POST http://localhost:3001/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"message":"na biblioteca","draft":{"kind":"lost","description":"casaco","timeDescription":"ontem à tarde","asking":"location"}}'
```

No fim da conversa, a resposta traz `"saved"` com o tipo (`lost` ou `found`) e o `id` do registo, e o `draft` volta vazio.

**Na base de dados:**

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Dentro do `psql`, corre `SELECT * FROM cases.lost_item_reports;` (ou `cases.found_item_reports`) e depois `\q` para sair. As tabelas da API estão no schema `cases` ([convenções da base de dados](sprint-b/03-convencoes-da-base-de-dados.md)).

## 7. Testes e verificações

São os passos principais do job de testes do CI, que corre em cada pull request. Convém correrem sem erros antes de abrires um PR.

O CI também instala as dependências com `pnpm install --frozen-lockfile`, por isso o `code/pnpm-lock.yaml` tem de ir no commit. Tem ainda um segundo job, que constrói as imagens e arranca em Docker a web, a API e o worker, sem o Ollama, por isso o assistente corre sem IA. Para o reproduzir localmente: `docker compose up --build --detach --wait web worker`.

```bash
pnpm lint        # análise do código (API, web e worker)
pnpm build       # compila a API, a web e o worker
pnpm test        # testes unitários (API e worker)
pnpm test:e2e    # testes de integração: precisam da base de dados a correr e das tabelas criadas (secção 5)
```

## 8. Tarefas do dia a dia

| Quando | O que correr |
|---|---|
| Depois de um `git pull` | Opção A: `docker compose up --build -d`. Opção B: `pnpm install`, `pnpm --filter api exec prisma generate`, `pnpm --filter api exec prisma migrate deploy` e `docker compose up ollama-pull` (não faz mal correr os quatro por precaução) |
| Para alterar o modelo de dados | Com a base de dados a correr, edita `code/apps/api/prisma/schema.prisma`. Depois corre `pnpm --filter api prisma:migrate --name descricao-curta`, que cria e aplica uma migração em `code/apps/api/prisma/migrations/` (tem de ir no commit). Por fim corre `pnpm --filter api exec prisma generate`, porque o Prisma 7 não atualiza o cliente sozinho |
| Para adicionar uma dependência | `pnpm --filter api add <pacote>`, `pnpm --filter web add <pacote>` ou `pnpm --filter worker add <pacote>` (com `-D` se for só para desenvolvimento) |
| Para mudar de modelo de linguagem | Muda o `OLLAMA_MODEL` no `.env` e corre `docker compose up ollama-pull`. Depois, na opção A, `docker compose up -d worker` (o `docker compose restart` não volta a ler o `.env`); na opção B, `Ctrl+C` no terminal 4 e `pnpm --filter worker start:dev` |
| Para apagar os dados e começar do zero | `docker compose down`, `docker volume rm lost-and-found_db-data`, `docker compose up -d --wait db ollama` e `pnpm --filter api exec prisma migrate deploy`. Assim o modelo descarregado mantém-se; o `docker compose down -v` também o apagaria |

## 9. Parar tudo

| O que parar | Como |
|---|---|
| API, web e worker (opção B) | `Ctrl+C` no terminal de cada um |
| Containers, guardando os dados | `docker compose stop` |
| Containers, apagando-os mas guardando os dados | `docker compose down` |
| Containers e dados | `docker compose down -v` (**apaga a base de dados e o modelo descarregado**) |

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
| `port is already allocated`, `address already in use`, `EADDRINUSE` na porta 3001 ou 3002, ou o aviso `Port 3000 is in use ..., using available port ... instead` | Outro programa está a usar a porta (por exemplo, um PostgreSQL ou o Ollama instalados no computador, ou a opção A ainda a correr). Atenção: no último caso a web abre noutra porta, e em <http://localhost:3000> não vês o código que estás a editar | Para o outro programa ou corre `docker compose down`. Um Ollama instalado no computador para com `sudo systemctl stop ollama` no Linux; no macOS e no Windows, fecha a aplicação Ollama. Para ver quem usa a porta: `sudo lsof -i :5432` (Linux e macOS; troca a porta conforme o caso) |
| `P1001: Can't reach database server at localhost:5432`, `/health` responde 503, ou a API não consegue ligar-se à base de dados | A base de dados não está a correr ou ainda está a arrancar | `docker compose up -d --wait db` e repete o comando |
| `Authentication failed` ou `password authentication failed` | Mudaste a password no `.env` depois de a base de dados ter sido criada. O PostgreSQL só lê a password da primeira vez | `docker compose down -v` (apaga os dados e o modelo descarregado) e repete a [secção 4](#4-opção-a-tudo-em-docker) ou a [secção 5](#5-opção-b-desenvolvimento), conforme a opção que usas |
| ``The table `lost_item_reports` does not exist in the current database`` (no terminal da API) ou `relation "lost_item_reports" does not exist` (no `psql`) | As tabelas não foram criadas | `pnpm --filter api exec prisma migrate deploy` |
| A web mostra "Não foi possível guardar o registo" | A API não está a correr ou deu erro | Vê o terminal da API e o `/health` |
| O assistente diz "O assistente não respondeu" | O worker não está a correr | Arranca-o (terminal 4 na opção B, ou `docker compose up -d worker`) |
| O assistente mostra "A IA não está disponível" e faz só perguntas fixas | O Ollama não está a correr ou ainda não descarregou o modelo, e `curl http://localhost:3002/health` responde `"llm":"down"`. Com `"cold"`, o modelo ainda está a carregar: espera um pouco | `docker compose up -d --wait ollama` e `docker compose up ollama-pull` |
| O assistente demora muito a responder | O modelo corre no processador. O worker carrega-o ao arrancar e o Ollama mantém-no em memória 30 minutos depois da última mensagem; fora disso, a primeira resposta demora mais. Ao fim de 5 s, a página avisa e dá o link do formulário | Normal com o modelo por carregar. Se for sempre lento, confirma que o Docker tem memória suficiente, com `docker info --format "{{.MemTotal}}"` ([secção 1](#1-o-que-tens-de-instalar)) |
| `no space left on device` ao construir as imagens ou ao descarregar o modelo | A opção A precisa de cerca de 13 GB (11 GB são da imagem do Ollama e do modelo), mais a cache de build | Liberta espaço com `docker system prune` ou aumenta o disco do Docker Desktop (Settings → Resources) |
| `ERR_PNPM_IGNORED_BUILDS` no `pnpm install` | Uma dependência nova quer correr scripts de instalação | Acrescenta-a a `allowBuilds` em `code/pnpm-workspace.yaml`, com `true` se o script for necessário e `false` se não for |
| O build Docker da API falha com `getaddrinfo EAI_AGAIN binaries.prisma.sh` | O DNS interno do Docker Desktop perde pedidos, e o build desiste ao fim de 5 segundos sem descarregar os binários do Prisma. Repetir não ajuda, e no CI do GitHub não acontece | Acrescenta `"dns": ["1.1.1.1", "8.8.8.8"]` à configuração do Docker Engine e reinicia o Docker. No Docker Desktop, é em Settings → Docker Engine → **Apply & restart**; no Linux, a configuração está em `~/.docker/daemon.json`. Os containers passam a usar estes servidores de DNS |
