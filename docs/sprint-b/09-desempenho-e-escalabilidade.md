# Desempenho e escalabilidade

**Estado:** Rascunho · **Responsável:** Francisco · **Última revisão:** 2026-12-05

Como se mede o desempenho do produto com carga (EV-06, #76), contra o [NFR-04](../sprint-a/08-nfrs.md): p95 dos endpoints síncronos ≤ 500 ms com 20 utilizadores em simultâneo, p95 da resposta do assistente ≤ 5 s e p95 entre o registo e a sugestão gravada ≤ 60 s.

## O que está feito

- Guião de carga em [`perf/journey.js`](../../perf/journey.js), para o [k6](https://k6.io). Antes da carga, entra com o login simulado como o membro de teste (US-01), e todos os utilizadores virtuais usam essa sessão. Cada utilizador virtual faz a jornada que já existe:
  1. abre a página inicial;
  2. regista uma perda pelo formulário e lê o registo;
  3. descreve a perda ao assistente em duas mensagens, com pausas como as de uma pessoa a escrever;
  4. vê o contador de notificações por ler, abre a página das notificações e a lista (US-18).
- Recolha das métricas durante o teste em [`perf/metrics.mjs`](../../perf/metrics.mjs): corre o k6 e lê o `/metrics` da api e do worker (EN-06, [observabilidade](10-logs-health-checks-e-metricas.md)) a cada 5 s. No fim mostra, por serviço:
  - o CPU, a memória e o atraso do event loop;
  - as filas, a dead-letter queue e o outbox;
  - as chamadas ao modelo;
  - o tempo de cada rota no servidor, ordenado pelo tempo ocupado.

  Diz também quantas leituras do `/metrics` falharam em cada serviço, com o motivo da primeira, no ecrã e no JSON (`scrapes`). Se alguma falhou, os valores só contam as que correram bem: filas a 0 com leituras falhadas não querem dizer que as filas estiveram vazias.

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
| Medir o p95 entre o registo e a sugestão gravada (≤ 60 s) com carga | A US-12 e a US-14 já estão na `main`. Num teste manual levou 20 a 30 s (ver "Medições manuais"), mas falta medi-lo com 20 utilizadores | Juntar ao guião a espera pela sugestão |
| Juntar o balcão à jornada | O endpoint ainda não está na `main` | US-20 (#50) |
| Medir o assistente com o modelo a responder, com carga | Nos ensaios com carga o worker estava sem modelo (modo degradado). Num teste manual, com o modelo, uma resposta já passou muito dos 5 s (ver "Medições manuais") | Modelo no ambiente onde se corre o teste; aquecimento do modelo (#223) |
| Correr no ambiente de produção, guardar os resultados aqui e dizer até quantos utilizadores aguenta | O deploy contínuo (EN-03) já está na `main`, mas o teste ainda não correu lá | — |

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

**Onde está o gargalo:** no assistente. No cenário `capacity`, o `POST /chat` ocupou 181 s dos 191 s que a api passou a responder, e esse tempo é passado à espera do worker, que por sua vez espera pelo modelo. Mesmo sem modelo, cada chamada só falha depois de tentar ligar-se ao Ollama (p95 ≤ 1 s). As medições manuais com o modelo (abaixo) confirmam-no: uma só resposta do assistente demorou 16 s, sem carga nenhuma, contra os 5 s do NFR-04. É aí que o ambiente parte, antes da api e da base de dados. Falta medir quanto piora com 20 utilizadores (ver "O que falta").

### Medições manuais, 2026-12-04

Num portátil de desenvolvimento, com o `docker compose` e o Ollama, uma pessoa de cada vez, sem k6. Registadas na #223. Não são um p95 com carga, mas já mostram onde o NFR-04 não se cumpre.

| O quê | Tempo | NFR-04 |
|---|---|---|
| Resposta do assistente, com o modelo já carregado | 16 s | p95 ≤ 5 s: não cumpre |
| Resposta do assistente, com o modelo a frio | 30 s, e depois passa às perguntas fixas (`TimeoutError` no worker) | p95 ≤ 5 s: não cumpre |
| Do registo do objeto até à sugestão gravada | 20 a 30 s | p95 ≤ 60 s: cumpre, sem carga |

A #223 trata do aquecimento do modelo e do que a interface diz enquanto espera. Se o p95 de 5 s não for possível em CPU, o NFR-04 tem de ser revisto com a equipa (proposta, ainda não decidida).
