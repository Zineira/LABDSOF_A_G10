# Desempenho e escalabilidade

**Estado:** Rascunho · **Responsável:** Francisco · **Última revisão:** 2026-12-03

Como se mede o desempenho do produto com carga (EV-06, #76), contra o [NFR-04](../sprint-a/08-nfrs.md): p95 dos endpoints síncronos ≤ 500 ms com 20 utilizadores em simultâneo, p95 da resposta do assistente ≤ 5 s e p95 entre o registo e a sugestão gravada ≤ 60 s.

## O que está feito

- Guião de carga em [`perf/journey.js`](../../perf/journey.js), para o [k6](https://k6.io). Antes da carga, entra com o login simulado como o membro de teste (US-01), e todos os utilizadores virtuais usam essa sessão. Cada utilizador virtual faz a jornada que já existe:
  1. abre a página inicial;
  2. regista uma perda pelo formulário e lê o registo;
  3. descreve a perda ao assistente em duas mensagens, com pausas como as de uma pessoa a escrever;
  4. vê o contador de notificações por ler, abre a página das notificações e a lista (US-18).
- Recolha das métricas durante o teste em [`perf/metrics.mjs`](../../perf/metrics.mjs): corre o k6 e lê o `/metrics` da api e do worker (EN-06, [observabilidade](observabilidade.md)) a cada 5 s. No fim mostra, por serviço:
  - o CPU, a memória e o atraso do event loop;
  - as filas, a dead-letter queue e o outbox;
  - as chamadas ao modelo;
  - o tempo de cada rota no servidor, ordenado pelo tempo ocupado.

  A rota com mais tempo ocupado, ou o serviço com mais CPU, é onde está o gargalo. O p95 de cada rota vem dos buckets do histograma, por isso diz-se como "≤ limite do bucket".
- Os limites do NFR-04 são thresholds do k6: o comando termina com erro se algum falhar. Um pedido com erro também conta, e o limite é menos de 1 % de erros.
- Dois cenários:
  - `nfr` (o padrão): 20 utilizadores durante 2 minutos, o que o NFR-04 pede;
  - `capacity`: sobe até 20, 50 e 100 utilizadores, para o relatório dizer até onde o ambiente aguenta.
- Só dados sintéticos: as perdas criadas acabam em "(teste de carga)", para se poderem apagar depois.

## Como correr

Com o `docker compose` a correr, com `MOCK_LOGIN_ENABLED=true` na api (ou contra o ambiente de produção):

```sh
node perf/metrics.mjs -- k6 run perf/journey.js
node perf/metrics.mjs -- k6 run -e SCENARIO=capacity perf/journey.js
k6 run -e API_URL=https://... -e WEB_URL=https://... perf/journey.js
```

O `k6 run` também corre sozinho, sem as métricas dos serviços. Fora do Docker, ou em produção, o endereço do `/metrics` muda-se com `API_METRICS` e `WORKER_METRICS`. Em produção, o `/metrics` só se lê na rede interna.

O resumo completo do k6 fica em `perf/results/<data>-<cenário>.json` e o das métricas em `perf/results/<data>-metrics.json`. No ecrã aparece o p95 de cada tipo de pedido, com OK ou FALHA, e o resumo de cada serviço.

Para apagar as perdas criadas pelo teste:

```sql
DELETE FROM cases.lost_item_reports WHERE description LIKE '%(teste de carga)';
```

## O que falta

| Falta | Porquê | Depende de |
|---|---|---|
| Medir o p95 entre o registo e a sugestão gravada (≤ 60 s) | Os registos ainda não publicam eventos para o worker, por isso ainda não há sugestões | US-12 (#42) e US-14 (#44) ligadas aos eventos (EN-04) |
| Juntar o balcão à jornada | O endpoint ainda não está na `main` | US-20 (#50) |
| Medir o assistente com o modelo a responder | Nos ensaios locais o worker estava sem modelo (modo degradado). O gargalo esperado é o modelo, e só se confirma com ele | Modelo no ambiente onde se corre o teste |
| Correr no ambiente de produção, guardar os resultados aqui e dizer até quantos utilizadores aguenta | O ambiente de produção ainda não existe | EN-03 (#62) |

## Resultados

Ainda sem resultados no ambiente de produção.

### Ensaio local, 2026-12-03

Num portátil de desenvolvimento, com o `docker compose` (api, worker, web, PostgreSQL, RabbitMQ e Mailpit) e sem o Ollama. Por isso, o worker estava em modo degradado: cada chamada ao modelo falhou e o assistente respondeu com perguntas fixas. **O tempo do assistente destes ensaios não conta para o NFR-04.** Servem para confirmar o guião e ver como se portam a api, a web e o broker.

| Cenário | Utilizadores | p95 síncronos | p95 assistente | Erros | Pedidos/s | Resultados |
|---|---|---|---|---|---|---|
| `nfr` | 20 durante 2 min | 14 ms | 1141 ms (sem modelo) | 0 % | 11,2 | [k6](../../perf/results/2026-12-03-22-30-nfr.json), [métricas](../../perf/results/2026-12-03-22-30-metrics.json) |
| `capacity` | até 100 | 14 ms | 544 ms (sem modelo) | 0 % | 25,4 | [k6](../../perf/results/2026-12-03-22-33-capacity.json), [métricas](../../perf/results/2026-12-03-22-33-metrics.json) |

Com 100 utilizadores em simultâneo:
- a api gastou 0,04 núcleos e no máximo 196 MB, e o worker 0,02 núcleos e 166 MB;
- o atraso do event loop não passou de 12 ms;
- as filas, a dead-letter queue e o outbox ficaram sempre a 0.

Nada disto chegou perto de um limite. Os endpoints síncronos ficaram com o p95 ≤ 50 ms na api e de 14 ms vistos pelo k6, incluindo as páginas da web, e o NFR-04 pede ≤ 500 ms.

**Onde está o gargalo:** no assistente. No cenário `capacity`, o `POST /chat` ocupou 181 s dos 191 s que a api passou a responder, e esse tempo é passado à espera do worker, que por sua vez espera pelo modelo. Mesmo sem modelo, cada chamada só falha depois de tentar ligar-se ao Ollama (p95 ≤ 1 s). Com o modelo a responder, espera-se que cada pedido ao assistente passe a demorar segundos em vez de milissegundos, e que seja aí que o ambiente parta, antes da api e da base de dados. É uma suposição, por confirmar com o modelo (ver "O que falta").
