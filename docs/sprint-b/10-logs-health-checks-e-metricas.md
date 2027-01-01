# Logs, health checks e métricas

**Estado:** Rascunho · **Responsável:** Leonardo · **Última revisão:** 2027-01-01

Guia para as fatias, sobre o que foi construído na EN-05 (#64, logs e correlation ID) e na EN-06 (#65, health checks e métricas). Os requisitos estão na [NFR-06](../sprint-a/08-nfrs.md) (observabilidade) e na NFR-04 (desempenho). O [dashboard](#dashboard), com o Prometheus e o Grafana, é a EN-10 (#69), do Sprint C.

O código está em `src/logging/`, `src/metrics/` e `src/setup-http.ts`, iguais na api e no worker.

## Logs

A api e o worker escrevem **uma linha JSON por registo**:

```json
{"level":"warn","pid":1,"timestamp":1796247446941,"message":"request","context":"HTTP","correlationId":"3f2a…","method":"GET","route":"/lost-items/:id","status":404,"durationMs":3}
```

| Campo | O que é |
|---|---|
| `level` | `log`, `warn`, `error`, `debug`, `verbose` ou `fatal` |
| `timestamp` | Milissegundos desde 1970 |
| `message` | A mensagem |
| `context` | Quem escreveu, por exemplo `ChatService` ou `HTTP` |
| `correlationId` | O pedido a que a linha pertence. Fica de fora quando não há pedido, como no arranque |
| Outros | Os objetos passados depois da mensagem vão para o topo da linha |

**Como escrever:** com o `Logger` do Nest, como até agora. O `correlationId` entra sozinho:

```ts
private readonly logger = new Logger(MinhaClasse.name);
this.logger.warn('Sugestão rejeitada', { suggestionId });
```

**Regras** (NFR-02, T-13):

- Registar IDs, nunca o conteúdo dos registos nem dados pessoais (descrições, detalhes, nomes, emails, mensagens do assistente).
- Os campos `description`, `location`, `timeDescription`, `details` e `draft` aparecem como `[REDACTED]`, mesmo que alguém os registe por engano. É uma rede de segurança, não uma licença.
- Para ler os logs mais facilmente fora do Docker, há `LOG_FORMAT=text` no `.env`.

**A linha de cada pedido** (`context: "HTTP"`) é escrita quando a resposta termina, com o método, a **rota** (`/lost-items/:id`, nunca o URL com o ID), o estado e a duração. O nível é `log` abaixo de 400, `warn` em 4xx e `error` em 5xx. O `/health` e o `/metrics` só aparecem quando falham, porque o Docker e o Prometheus os chamam a cada poucos segundos.

## Correlation ID

Segue um pedido de ponta a ponta:

1. Chega no cabeçalho `x-correlation-id`. Se faltar, ou não for válido (só letras, algarismos e hífenes, até 64 caracteres), a api cria um UUID.
2. Volta na resposta, no mesmo cabeçalho. Quem vê um erro pode dar esse ID a quem investiga.
3. Passa da api para o worker: o `WorkerClient` envia-o no cabeçalho.
4. Nos eventos, vai no campo `correlationId` do `DomainEvent`. O `createEvent` preenche-o com o ID do pedido em curso, e o evento leva-o pelo outbox e pelo broker. Cada consumidor trata o evento com esse ID, também nos retries, e os eventos que publicar levam-no também. Um evento criado fora de um pedido usa o seu `eventId`.

**Para chamar outro serviço por HTTP**, envia o ID:

```ts
import { CORRELATION_HEADER, getCorrelationId } from '../logging/correlation.js';

const correlationId = getCorrelationId();
const headers = correlationId ? { [CORRELATION_HEADER]: correlationId } : {};
```

**Para seguir um pedido:**

```bash
docker compose logs api worker | grep 3f2a…
```

No PowerShell, troca o `grep` por `Select-String`.

## Health checks

| Serviço | Endpoint | O que diz | Quando falha |
|---|---|---|---|
| api | `GET /health` | `{"status":"ok","database":"up"}` | 503 se a base de dados não responder |
| worker | `GET /health` | `{"status":"ok","llm":"up"}` com o modelo na memória, `"cold"` se está descarregado mas ainda não carregou, ou `"down"` sem ele | Nunca por causa do modelo: sem ele, o worker continua em modo degradado |
| web | `GET /health` | `{"status":"ok"}` | Só se o servidor do web não responder. Não depende da api |

O Docker Compose chama-os a cada 10 s (`healthcheck`), e `docker compose ps` mostra `(healthy)`. O CI espera por eles com `docker compose up --wait`.

## Métricas

A api e o worker expõem `GET /metrics` no formato do Prometheus. Em produção só a web fica exposta ([ADR-008](../adr/ADR-008-deployment-e-ci-cd.md)), por isso o `/metrics` só se lê na rede interna.

| Métrica | Tipo | Labels | Onde | Para quê |
|---|---|---|---|---|
| `http_requests_total` | Counter | `method`, `route`, `status` | api, worker | Pedidos e taxa de erros 5xx (NFR-06) |
| `http_request_duration_seconds` | Histogram | `method`, `route`, `status` | api, worker | Latência p95: ≤ 0,5 s nos endpoints síncronos e ≤ 15 s no assistente (NFR-04) |
| `abuse_blocks_total` | Counter | `reason` | api | Pedidos recusados pelos limites contra abuso, por limite (US-23) |
| `retention_records_total` | Counter | `action` | api | Registos tratados pela tarefa de retenção, por ação (US-25) |
| `retention_last_success_timestamp_seconds` | Gauge | — | api | Quando a tarefa de retenção acabou sem erros pela última vez. Fica a 0 até à primeira passagem |
| `llm_requests_total` | Counter | `outcome`: `success`, `error` ou `timeout` | worker | Chamadas ao modelo e falhas |
| `llm_request_duration_seconds` | Histogram | `outcome` | worker | Tempo das chamadas ao modelo |
| `llm_available` | Gauge | — | worker | 1 se o modelo está pronto, 0 se não está (NFR-06) |
| `events_published_total` | Counter | `type`, `outcome`: `success` ou `error` | api, worker | Eventos enviados ao broker e falhas no envio |
| `events_consumed_total` | Counter | `queue`, `outcome`: `success`, `retry` ou `dead_letter` | api, worker | Entregas tratadas por cada fila, retries e eventos que foram para a dead-letter queue |
| `event_handler_duration_seconds` | Histogram | `queue`, `outcome` | api, worker | Tempo de cada entrega, do handler ao ack |
| `event_queue_messages` | Gauge | `queue` | api, worker | Mensagens à espera em cada fila do serviço (NFR-06) |
| `event_dead_letter_messages` | Gauge | `queue` | api, worker | Mensagens na dead-letter queue de cada fila (NFR-06) |
| `event_broker_connected` | Gauge | — | api, worker | 1 se há ligação ao broker, 0 se não há |
| `outbox_pending_events` | Gauge | — | api | Eventos no outbox à espera do broker. Sem base de dados fica `NaN` |
| `process_*`, `nodejs_*` | Vários | — | api, worker | CPU, memória e event loop |

**Regras:**

- A `route` é a mesma dos logs. Um pedido sem rota (404, JSON inválido) conta como `unmatched`, e um método desconhecido como `OTHER`.
- O `/health` e o `/metrics` não contam, para não baixarem a latência.
- Numa label nunca vão IDs, textos livres nem dados pessoais (T-13): cada valor diferente cria uma série nova.
- Uma métrica nova regista-se no `metrics` de `src/metrics/metrics.ts`, com `registers: [metrics]`.
- As métricas dos eventos só têm valores com o RabbitMQ (`RABBITMQ_URL`); sem ele, `event_broker_connected` fica a 0. O tamanho das filas é perguntado ao broker em cada leitura do `/metrics`, só para as filas que o serviço consome. Sem ligação, essas séries desaparecem em vez de ficarem com um valor antigo.

**Para ver agora**, com o Docker Compose a correr:

```bash
curl http://localhost:3001/metrics
curl http://localhost:3002/metrics
```

## Dashboard

O Prometheus lê o `/metrics` da api e do worker a cada 15 s, e o Grafana mostra os SLIs da NFR-06 (EN-10, #69). Os dois arrancam com o Docker Compose.

| Onde | Como abrir |
|---|---|
| No PC | <http://localhost:3003> |
| No servidor | `ssh -L 3003:localhost:3003 azureuser@158.158.40.41` e abrir <http://localhost:3003> |

Abre sem login e só para ver. Não está exposto na internet: tal como o Mailpit e o RabbitMQ, só escuta na própria máquina.

| Painel | O que mostra | Quando preocupa |
|---|---|---|
| Api, Worker | Se o Prometheus consegue ler cada serviço | Vermelho: o serviço está em baixo |
| Modelo de IA | `llm_available` | Laranja: modo sem IA. O produto continua a funcionar |
| Broker | A pior das duas ligações, a da api e a do worker | Vermelho: os eventos esperam no outbox |
| Eventos no outbox | Eventos que ainda não saíram para o broker | Laranja e a subir: o broker está em baixo |
| Dead-letter queues | Eventos que falharam todas as tentativas | Vermelho: já não saem sozinhos |
| Taxa de erros 5xx da api | Nos últimos 5 minutos | Acima de 0 |
| Latência p95 da api, sem o assistente | Nos últimos 5 minutos, com o limite da NFR-04 | Acima de 500 ms |
| Latência p95 do assistente | O `/chat`, com o limite da NFR-04 | Acima de 15 s |
| Eventos à espera | Cada fila do RabbitMQ e o outbox | A subir sem descer |
| Entregas falhadas | Retries e dead-letter por fila, desde o arranque do serviço | A `api.notifications` a subir: o email está em baixo |
| Disponibilidade ao longo do tempo | Quando cada parte caiu e quando voltou | — |

**Da falha ao pedido.** O dashboard diz que há um problema e quando começou. Para chegar ao pedido, procura-se nos logs dessa hora o `correlationId` e segue-se por ele da api ao worker ([Correlation ID](#correlation-id)):

```bash
docker compose logs --since 10m api worker | grep '"level":"error"'
docker compose logs api worker | grep <correlation ID>
```

**Para mudar o dashboard,** edita-se o [operacao.json](../../code/observability/grafana/dashboards/operacao.json). Não se grava pela interface: assim o que está no servidor é sempre o que está no git.

**Limites:**

- O p95 é estimado pelos intervalos do histograma (0,1 s, 0,25 s, 0,5 s, …), por isso é aproximado.
- O primeiro erro 5xx de uma rota pode não aparecer na taxa: o Prometheus só mede o aumento a partir da segunda leitura. Os seguintes aparecem.
- As métricas ficam 15 dias. Não há alertas: é preciso abrir o dashboard.
