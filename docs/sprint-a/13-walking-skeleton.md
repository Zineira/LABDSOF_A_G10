# Walking skeleton

**Estado:** Concluído · **Responsável:** Francisco Leal · **Última revisão:** 2026-11-01

```mermaid
flowchart LR
  B[Browser] -- "formulário e conversa" --> W["Aplicação web<br/>Next.js"]
  W -- "POST /lost-items<br/>GET /lost-items/:id<br/>POST /chat" --> A["API<br/>NestJS"]
  A -- "SQL (Prisma)" --> DB[(PostgreSQL)]
  A -- "POST /chat" --> K["Worker<br/>NestJS"]
  K -- "HTTP" --> O["Ollama<br/>qwen2.5:3b"]
  M["migrate<br/>Prisma Migrate"] -. "cria as tabelas antes de a API arrancar" .-> DB
  P["ollama-pull"] -. "descarrega o modelo" .-> O
```

| Componente | Pasta ou serviço | Tecnologia | O que faz no skeleton |
|---|---|---|---|
| Aplicação web | [`code/apps/web`](../../code/apps/web) | Next.js 16 (App Router), React 19 | Formulário, página do assistente (`/chat`) e página do registo criado. Só o servidor Next.js chama a API; o browser nunca fala diretamente com ela |
| API | [`code/apps/api`](../../code/apps/api) | NestJS 12, Prisma 7 | Valida os pedidos e grava e lê os registos. Passa as mensagens do assistente ao worker e, no fim da conversa, grava o registo. Expõe o health check |
| Worker | [`code/apps/worker`](../../code/apps/worker) | NestJS 12 | Conduz a conversa: decide o que perguntar e usa o modelo de linguagem. Não acede à base de dados |
| Modelo de linguagem | serviço `ollama` no [`code/docker-compose.yml`](../../code/docker-compose.yml) | Ollama 0.40.12, modelo `qwen2.5:3b` | Corre o modelo localmente, no processador. O serviço `ollama-pull` descarrega o modelo e termina |
| Base de dados | serviço `db` | PostgreSQL 18 | Tabelas `lost_item_reports` e `found_item_reports` |
| Migrações | serviço `migrate` | Prisma Migrate | Aplica as migrações de [`code/apps/api/prisma/migrations`](../../code/apps/api/prisma/migrations) e termina |

**API** (<http://localhost:3001>)

| Método | Endpoint | Resposta |
|---|---|---|
| `POST` | `/lost-items` | 201 com o registo criado; 400 se a descrição estiver vazia ou se algum campo tiver mais de 500 caracteres. O local, a hora e os detalhes são opcionais |
| `GET` | `/lost-items/:id` | 200 com o registo; 400 se o identificador não for um UUID; 404 se não existir |
| `POST` | `/chat` | 200 com a resposta do assistente, o rascunho (`draft`) e se usou o modelo (`usedAi`); no fim da conversa, também o registo gravado (`saved`). 400 se a mensagem estiver vazia, tiver mais de 1000 caracteres ou o rascunho tiver campos inválidos; 502 se o worker terminar a conversa sem o tipo ou o objeto; 503 se o worker não responder, responder com erro ou demorar mais de 90 s |
| `GET` | `/health` | 200 se a base de dados responder; 503 se não responder |

**Worker** (<http://localhost:3002>, chamado só pela API)

| Método | Endpoint | Resposta |
|---|---|---|
| `POST` | `/chat` | 200 com a resposta, o rascunho atualizado, se a conversa terminou (`complete`) e se usou o modelo (`usedAi`). Não grava nada |
| `GET` | `/health` | Sempre 200: `"llm":"up"` se o modelo estiver na memória, `"cold"` se ainda não carregou, `"down"` se não existir ou o Ollama não responder |


## Assistente de conversa

### Como decorre a conversa

- O assistente pergunta, por esta ordem, o que ainda falta: se a pessoa perdeu ou encontrou o objeto, que objeto é, a sala ou local, a hora e os detalhes que o descrevem (cor, marca, autocolantes, o que tinha dentro).
- As perguntas fixas e os exemplos dados ao modelo não pedem dados pessoais, como números de documentos ou de cartões, e a página avisa para não os escrever. A pergunta dos detalhes que o modelo escreve não passa por nenhum filtro.
- Uma só frase pode preencher vários campos: «perdi a minha mochila azul na B201 ontem à tarde» deixa só os detalhes por perguntar.
- A API não guarda a conversa. Cada resposta traz um rascunho com o que já se sabe, que a web devolve com a mensagem seguinte. No fim fica só o registo.

### O que o modelo faz

| O modelo faz | Fica fixo no código |
|---|---|
| Tira o tipo, o objeto, o local e a hora de cada mensagem. O Ollama obriga a resposta a seguir um esquema JSON | As perguntas sobre o tipo, o objeto, o local e a hora, em português de Portugal ([`texts.ts`](../../code/apps/worker/src/chat/texts.ts)) |
| Escreve a pergunta dos detalhes, adaptada ao objeto | A decisão do que perguntar a seguir e de quando gravar |

Os prompts, com exemplos de pergunta e resposta, estão em [`prompts.ts`](../../code/apps/worker/src/chat/prompts.ts).

### Salvaguardas

| Risco | Medida | Referência |
|---|---|---|
| O modelo inventa valores | O objeto, o local e a hora vindos do modelo só são aceites se as palavras com 3 ou mais letras estiverem na mensagem da pessoa, e o mesmo texto não preenche dois campos. O tipo vem das palavras «perdi» ou «encontrei» e, se faltarem, do modelo, sem esta verificação. A pergunta dos detalhes só é usada se for uma pergunta com até 300 caracteres | Enunciado 5.6.3 |
| Texto enviado ao modelo | O modelo corre localmente, por isso nenhum texto sai da máquina. Durante a conversa, a resposta sobre os detalhes não é enviada ao modelo: fica guardada como a pessoa a escreveu (só cortada aos 500 caracteres). Essa resposta faz parte da descrição da perda que a correspondência vai comparar no Sprint B, sem identidade. Os detalhes privados do objeto encontrado nunca vão para o modelo | T-05, US-15 |
| Prompt injection | O texto da pessoa vai delimitado e marcado como dados; o Ollama obriga a resposta a seguir um esquema JSON; o modelo não tem ferramentas nem acesso à base de dados | T-06 |
| Pedidos malformados ou com campos desconhecidos | DTOs validados com `class-validator` (`whitelist`) na API e no worker | T-15 |

### Modo degradado

| Falha | O que acontece | O que a pessoa vê |
|---|---|---|
| Ollama em baixo, ou modelo ainda por descarregar | O worker usa as perguntas fixas. O tipo só é reconhecido se a mensagem tiver palavras como «perdi» ou «encontrei»; nas outras perguntas, cada mensagem conta como resposta à pergunta feita. A conversa chega ao fim e o registo é gravado | O aviso «A IA não está disponível de momento: o assistente faz perguntas fixas.» |
| Worker em baixo | `POST /chat` responde 503 | Uma mensagem de erro que aponta para o formulário, que continua a funcionar |

Os dois casos foram testados à mão a 2026-10-30, parando os containers. O CI corre sempre o assistente sem o Ollama ([Build e CI](#build-e-ci)).

## Limitações

O skeleton prova a ligação entre os componentes, e não o produto do MVP. Estas diferenças ficam resolvidas no Sprint B, salvo indicação em contrário:

| Limitação | O que muda no produto |
|---|---|
| **Regista objetos encontrados pelo assistente.** Parece contrariar o FB-01, mas o registo não mostra nem consulta o inventário | Só quem guarda os objetos os regista (US-08). O assistente passa a registar só perdas (US-05) |
| **Não tem login nem papéis.** Qualquer pessoa com o identificador pode ler um registo em `GET /lost-items/:id` | Login simulado e autorização por papel (US-01, US-02) |
| **Grava no fim da conversa, sem resumo para confirmar** | A pessoa confirma o resumo antes de gravar (US-05) |
| **Prompt injection:** no [teste do ADR-001](../adr/ADR-001-modelo-de-linguagem-local.md#alternativas-consideradas), uma tentativa mudou o tipo e o objeto em todos os modelos testados. Sem o resumo, um valor errado pode ficar gravado | A salvaguarda é a confirmação humana, e não o modelo. Os casos adversos entram no dataset de avaliação (EV-01) |
| **A pergunta dos detalhes não passa por um filtro de dados pessoais**, além do limite de 300 caracteres | Proteção do prompt e dos dados pessoais (US-15) |
| **O texto do assistente e um comentário no código dizem que os detalhes servem para confirmar o dono.** A regra atual distingue a descrição da perda dos detalhes privados do objeto encontrado, que só quem guarda conhece | Texto e comentário a alinhar com a regra (US-05, US-15) |
| **Sem correspondência, aviso nem balcão.** Não há broker, sugestões, email, confirmação de posse ou entrega | Jornada principal do Sprint B ([03-user-journeys.md](03-user-journeys.md)) |
| **Latência com vários utilizadores por medir.** O modelo corre no processador, a 1 a 6 s por mensagem no teste do ADR-001 | Medir no EV-06 (Sprint C) |

## Demo da review

**Dizer antes de mostrar:** "O skeleton ainda regista objetos encontrados pelo assistente e não tem login. Isso muda no Sprint B: só quem guarda os objetos os regista, e os membros nunca os veem."

**Preparar antes da review:** arrancar com `docker compose up --build` ([Deploy em containers](#deploy-em-containers)) e esperar que o `ollama-pull` termine, para o modelo já estar descarregado.

1. Em <http://localhost:3000>, registar uma perda pelo formulário e abrir a página do registo criado.
2. Em <http://localhost:3000/chat>, escrever «perdi a minha mochila azul na B201 ontem à tarde». O assistente só pergunta os detalhes. Responder, e o registo fica gravado.
3. Correr `docker compose stop ollama` e iniciar uma nova conversa. Aparece o aviso de que a IA não está disponível, e a conversa chega ao fim com perguntas fixas.
4. Correr `docker compose stop worker` e enviar outra mensagem. Aparece um erro que aponta para o formulário, e o formulário continua a funcionar.
5. Correr `docker compose start ollama worker` para repor o sistema.

## Como correr

**Pré-requisitos:** Docker com Compose v2. Para o assistente, cerca de 11 GB de disco (8,5 GB da imagem do Ollama e 1,9 GB do modelo) e cerca de 2,5 GB de RAM livre. Para correr em modo dev fora do Docker: Node.js 24 e pnpm 12.

Todos os comandos correm dentro da pasta `code/`, onde estão o workspace pnpm e o Docker Compose. O passo a passo está no guia [Como correr o projeto](../getting-started.md).

### Deploy em containers

```bash
cd code
cp .env.example .env   # e mudar a password
docker compose up --build
```

A aplicação fica em <http://localhost:3000> e o assistente em <http://localhost:3000/chat>. Da primeira vez, o serviço `ollama-pull` descarrega o modelo; até acabar, o assistente faz perguntas fixas. A API (3001), o worker (3002), o Ollama (11434) e a base de dados só ficam acessíveis a partir da própria máquina.

### Dev

```bash
cd code
cp .env.example .env
pnpm install
pnpm --filter api exec prisma generate        # gera o cliente Prisma
docker compose up -d --wait db ollama         # base de dados e Ollama, à espera que fiquem prontos
pnpm --filter api exec prisma migrate deploy
docker compose up ollama-pull                 # descarrega o modelo e termina

# Cada um dos comandos seguintes fica a correr: usa um terminal para cada
pnpm --filter api start:dev                   # API em http://localhost:3001
pnpm --filter worker start:dev                # worker em http://localhost:3002
pnpm --filter web dev                         # web em http://localhost:3000
```

### Testes

```bash
pnpm test        # unitários: API e worker
pnpm test:e2e    # integração da API; precisa da base de dados a correr e das migrações aplicadas
```

- **Worker:** a conversa com e sem modelo, a verificação contra valores inventados e a garantia de que, durante a conversa, a resposta sobre os detalhes não vai para o modelo.
- **API:** `POST /chat` grava a perda ou o objeto encontrado no fim da conversa, rejeita mensagens vazias e campos desconhecidos no rascunho, e responde 503 sem o worker. Nos testes de integração, o worker é substituído por um duplo, para testar a API e a base de dados sem depender do modelo.

### Build e CI

O CI corre em cada pull request e em cada push para a `main`, com dois jobs:

| Job | O que faz |
|---|---|
| Lint, build e testes | Lint e build das três aplicações; testes unitários da API e do worker; migrações e testes de integração da API com um PostgreSQL de serviço |
| Imagens e arranque em containers | Constrói as imagens e arranca com o Docker Compose a web, a API (com a base de dados e as migrações) e o worker. Faz um smoke test: health checks, criar e ler uma perda, abrir a página e enviar uma mensagem ao assistente. Não arranca o Ollama (8,5 GB de imagem e 1,9 GB de modelo), por isso o assistente corre sem IA |

### Configuração e secrets

| Variável | Onde | Para quê |
|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL` | `.env` | Credenciais da base de dados |
| `OLLAMA_MODEL` | `.env` (por omissão `qwen2.5:3b`) | Modelo que o worker usa e que o `ollama-pull` descarrega |
| `WORKER_URL`, `OLLAMA_URL` | `docker-compose.yml`; fora do Docker usam `localhost` | Endereços do worker e do Ollama |
| `OLLAMA_KEEP_ALIVE` | Opcional, por omissão `30m`; `24h` no `docker-compose.prod.yml` | Quanto tempo o modelo fica na memória sem uso. O worker manda-o em cada pedido |
| `OLLAMA_TIMEOUT_MS` | Opcional, por omissão 30000. Fora do Docker lê-se do `.env`; no Docker tem de ser acrescentada ao `environment` do worker no `docker-compose.yml` | Tempo máximo de cada pedido ao modelo |

- As credenciais ficam no `.env`, que não vai para o git. O [`.env.example`](../../code/.env.example) não tem valores reais (T-16 do [modelo de ameaças](12-security-and-privacy.md)). Como o modelo é local, não há chaves de API.
- Os containers da API, da web e do worker correm com o utilizador `node`, não como root. O serviço `migrate` (que usa a fase de build da imagem da API) e o Ollama ainda correm como root.
- No job de testes do CI, a base de dados usa uma password própria. O job de containers usa a do `.env.example`, porque a base de dados só existe durante o job.
