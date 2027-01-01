# Desempenho e escalabilidade

**Estado:** Rascunho · **Responsável:** Francisco · **Última revisão:** 2027-01-01

Como se mede o desempenho do produto com carga (EV-06, #76), contra o [NFR-04](../sprint-a/08-nfrs.md): p95 dos endpoints síncronos ≤ 500 ms com 20 utilizadores em simultâneo, p95 da resposta do assistente ≤ 5 s e p95 entre o registo e a sugestão gravada ≤ 60 s.

## O que está feito

- Guião de carga em [`perf/journey.js`](../../perf/journey.js), para o [k6](https://k6.io). Antes da carga, entra com o login simulado como o membro e como o vigilante de teste (US-01), e todos os utilizadores virtuais usam essas duas sessões. Cada utilizador virtual faz a jornada principal, do lado do membro e do lado da portaria:
  1. abre a página inicial;
  2. regista uma perda pelo formulário, com o objeto, a sala e o intervalo de tempo (US-31), e lê o registo;
  3. como vigilante, regista o mesmo objeto, encontrado na mesma sala (US-08), e abre o inventário (US-26);
  4. como vigilante, vê a fila das sugestões a cada 2 s até aparecer a sugestão deste par (US-12, US-13), e valida-a (US-14);
  5. descreve a perda ao assistente em duas mensagens, com pausas como as de uma pessoa a escrever;
  6. vê o contador de notificações por ler, abre a página das notificações e a lista (US-17, US-18);
  7. como vigilante, abre o caso no balcão com o código do aviso (US-20), aprova a posse (US-21) e regista a entrega (US-24).
- Tempo do registo até à sugestão gravada: conta desde o pedido que regista o objeto até a sugestão aparecer na fila do vigilante. Fica na métrica `match_suggestion_duration`, com o limite do NFR-04 (p95 ≤ 60 s). Se a sugestão não aparecer em 120 s (`SUGGESTION_TIMEOUT_S`), conta os 120 s e a verificação "sugestão na fila" falha. Como a fila se vê a cada 2 s, o tempo medido pode ter até 2 s a mais. Cada utilizador virtual faz também de vigilante e vê a fila a cada 2 s, o que dá mais leituras da fila do que no uso real (suposição: poucos vigilantes ao mesmo tempo).
- A perda e o objeto de cada utilizador virtual levam uma marca só deles (por exemplo `ref3x12`), para a sugestão certa ser a mais provável da fila. A fila só mostra as 100 sugestões mais prováveis. O guião só valida a sugestão do próprio par, por isso as outras ficam por decidir e acumulam-se. Com muitas sugestões, uma já gravada pode ficar fora das 100 e o tempo medido fica acima do real.
- Recolha das métricas durante o teste em [`perf/metrics.mjs`](../../perf/metrics.mjs): corre o k6 e lê o `/metrics` da api e do worker (EN-06, [observabilidade](10-logs-health-checks-e-metricas.md)) a cada 5 s. No fim mostra, por serviço:
  - o CPU, a memória e o atraso do event loop;
  - as filas, a dead-letter queue e o outbox;
  - as chamadas ao modelo;
  - o tempo de cada rota no servidor, ordenado pelo tempo ocupado.

  Diz também quantas leituras do `/metrics` falharam em cada serviço, com o motivo da primeira, no ecrã e no JSON (`scrapes`). Se alguma falhou, os valores só contam as que correram bem: filas a 0 com leituras falhadas não querem dizer que as filas estiveram vazias.

  A rota com mais tempo ocupado, ou o serviço com mais CPU, é onde está o gargalo. O p95 de cada rota vem dos buckets do histograma, por isso diz-se como "≤ limite do bucket".
- Os limites do NFR-04 são thresholds do k6: o comando termina com erro se algum falhar. Um pedido com erro também conta, e o limite é menos de 1 % de erros.
- Dois cenários:
  - `nfr` (o padrão): 20 utilizadores durante 2 minutos, o que o NFR-04 pede. Com `-e VUS=5` corre com outro número de utilizadores, para ver onde o assistente deixa de responder a tempo;
  - `capacity`: sobe até 20, 50 e 100 utilizadores, para o relatório dizer até onde o ambiente aguenta.
- Só dados sintéticos: as perdas criadas acabam em "(teste de carga)" e os objetos têm "teste de carga" nos detalhes privados, para se poderem apagar depois.

## Como correr

Com o `docker compose` a correr, com `MOCK_LOGIN_ENABLED=true` na api (ou contra o ambiente de produção):

```sh
node perf/metrics.mjs -- k6 run perf/journey.js
node perf/metrics.mjs -- k6 run -e SCENARIO=capacity perf/journey.js
k6 run -e API_URL=https://... -e WEB_URL=https://... perf/journey.js
```

**Antes de correr, desligar os limites contra abuso** (US-23) no `.env`, com `LIMIT_IP_PER_MINUTE=0`, `LIMIT_CHAT_PER_MINUTE=0`, `LIMIT_CHAT_PER_DAY=0`, `LIMIT_CHAT_CONCURRENT=0` e `LIMIT_OPEN_LOST_REPORTS=0`, e reiniciar a api. O guião usa um só membro e um só IP para todos os utilizadores virtuais, e sem isto quase tudo dava `409` ou `429`. No fim, voltar a ligá-los.

O `k6 run` também corre sozinho, sem as métricas dos serviços. Fora do Docker, ou em produção, o endereço do `/metrics` muda-se com `API_METRICS` e `WORKER_METRICS`. Em produção, o `/metrics` só se lê na rede interna.

O resumo completo do k6 fica em `perf/results/<data>-<cenário>.json` e o das métricas em `perf/results/<data>-metrics.json`. No ecrã aparece o p95 de cada tipo de pedido, com OK ou FALHA, e o resumo de cada serviço.

Para apagar o que o teste criou (avisos, balcão, sugestões, objetos e perdas, por esta ordem):

```sql
DELETE FROM cases.notifications WHERE dedup_key IN (
  SELECT 'MATCH_FOUND:' || s.id FROM cases.match_suggestions s
  JOIN cases.lost_item_reports l ON l.id = s.lost_report_id
  WHERE l.description LIKE '%(teste de carga)');
DELETE FROM cases.desk_confirmations WHERE found_item_id IN (
  SELECT id FROM cases.found_items WHERE private_marks = 'teste de carga');
DELETE FROM cases.match_suggestions WHERE lost_report_id IN (
  SELECT id FROM cases.lost_item_reports WHERE description LIKE '%(teste de carga)')
  OR found_item_id IN (SELECT id FROM cases.found_items WHERE private_marks = 'teste de carga');
DELETE FROM cases.found_items WHERE private_marks = 'teste de carga';
DELETE FROM cases.lost_item_reports WHERE description LIKE '%(teste de carga)';
```

A projeção do worker (schema `matching`) fica com os registos apagados. Por isso, o melhor é correr o teste num ambiente que se possa deitar fora, e não no de produção com dados reais.

## O que falta

| Falta | Porquê | Depende de |
|---|---|---|
| Correr no ambiente de produção, guardar os resultados aqui e dizer até quantos utilizadores aguenta | O teste cria dados, pede os limites contra abuso desligados e deixa a IA ocupada durante minutos, no servidor que todos usam para a demonstração. É preciso combinar a hora com a equipa | Acordo da equipa e uma cópia de segurança antes ([backups](12-backup-e-reposicao-da-bd.md)) |
| Repetir com as mudanças da #223 | Os ensaios de 2027-01-01 são da `main` sem elas. Devem baixar o tempo do assistente, mas não mudam a correspondência, que é quem mais ocupa o modelo | #223 |
| Decidir o que fazer ao limite de 5 s do assistente | Com 5 pessoas ao mesmo tempo já não se cumpre em 2 CPU (ver as propostas em "Ensaio local, 2027-01-01") | Equipa |

## Resultados

Ainda sem resultados no ambiente de produção.

### Ensaio local, 2027-01-01: com o modelo, em 2 CPU

O primeiro ensaio com o modelo a responder (`qwen2.5:3b`) e com a jornada até à entrega no balcão. Foi num portátil de desenvolvimento (AMD Ryzen 7 7840HS), com a `main` e o `docker compose` completo. Para se aproximar da VM do servidor (2 vCPU, sem GPU), todos os containers ficaram presos aos mesmos 2 CPU e o modelo a 2 threads. **Não é o servidor:** lá, o CPU é mais lento, e uma resposta do assistente demora 10 a 45 s ([guião do modo degradado](13-app-sem-ia.md)), por isso estes tempos são otimistas.

O modelo estava carregado antes do primeiro cenário, o de 20 utilizadores, que correu com alguns registos de outros ensaios na base de dados. Entre os cenários apagaram-se os dados do teste, também na projeção do worker.

| Utilizadores | p95 síncronos (≤ 500 ms) | p95 assistente (≤ 5 s) | p95 registo até à sugestão (≤ 60 s) | Chamadas ao modelo falhadas | Erros | Resultados |
|---|---|---|---|---|---|---|
| 1 durante 2 min | 26 ms | **3,3 s** | 10,1 s | 0 de 19 | 0 % | [k6](../../perf/results/2027-01-01-21-51-nfr-1vu.json), [métricas](../../perf/results/2027-01-01-21-51-metrics.json) |
| 5 durante 2 min | 32 ms | 30,0 s: não cumpre | 32,3 s | 32 de 61 | 0 % | [k6](../../perf/results/2027-01-01-21-54-nfr-5vu.json), [métricas](../../perf/results/2027-01-01-21-54-metrics.json) |
| 20 durante 2 min (o que o NFR-04 pede) | 77 ms | 30,0 s: não cumpre | 59,0 s | 658 de 704 | 0 % | [k6](../../perf/results/2027-01-01-21-48-nfr.json), [métricas](../../perf/results/2027-01-01-21-48-metrics.json) |
| até 100 | 119 ms | 31,0 s: não cumpre | 90,4 s: não cumpre | 2414 de 2430 | 0 % | [k6](../../perf/results/2027-01-01-21-58-capacity.json), [métricas](../../perf/results/2027-01-01-21-58-metrics.json) |

Com 1 e com 5 utilizadores as amostras são pequenas (10 e 15 mensagens ao assistente, 5 e 10 objetos): servem para ver a diferença, não como p95 exato.

**Até quantos utilizadores aguenta, nestes 2 CPU:**
- **Formulário, inventário, fila e balcão:** até 100, o máximo que se testou, sem um único erro. A api usou em média 0,17 núcleos. Foi também a primeira vez que o balcão entrou na carga: o caso, a posse e a entrega ficaram com o p95 ≤ 100 ms na api.
- **Assistente com IA:** uma pessoa de cada vez, entre os valores testados. Com 5, metade das chamadas ao modelo já excede os 30 s. A conversa não se perde: passa às perguntas fixas, mas só depois de esperar.
- **Sugestões:** com 20 chegam à justa, e quase todas sem IA (255 das 257 saíram pelas regras). Com até 100 não chegam a tempo.

O tempo até à sugestão foi também medido na base de dados, sem o corte das 100 sugestões da fila nem a espera entre leituras. Com 20 utilizadores, os 39 objetos tiveram sugestão, com o p95 de 58,6 s. No cenário até 100, quando o teste acabou, só 67 dos 131 objetos tinham sugestão e a fila do worker tinha chegado aos 128 eventos, por isso os 90,4 s da tabela ficam abaixo do tempo real. A fila esvaziou uns minutos depois: os 131 tiveram sugestão, com o p95 de 222 s e o máximo de 224 s. Nenhum evento se perdeu nem foi para a dead-letter queue.

**Onde está o gargalo:** no modelo, e quem mais o ocupa é a correspondência. Por cada perda ou objeto novo, o worker pede ao mesmo tempo a pontuação de todos os pares candidatos, com até 10 eventos em paralelo. O Ollama, nesta configuração, responde a um pedido de cada vez, e os 30 s de limite contam também a espera na fila dele. Com muitos pares, quase todos desistem antes de serem atendidos, e as mensagens do assistente ficam na mesma fila. É por isso que os tempos ficam perto de 30 s e de 60 s: são um ou dois limites de tempo seguidos.

Propostas, ainda não decididas pela equipa:
1. Pontuar com a IA só os melhores pares segundo as regras (por exemplo, os 3 primeiros) e deixar os outros pelas regras.
2. Pedir ao modelo uma pontuação de cada vez, para o assistente não esperar atrás de dezenas de pares.
3. Rever o NFR-04: ou o assistente cumpre os 5 s com poucas pessoas ao mesmo tempo, ou é preciso um servidor com GPU ou mais CPU.

### Ensaio local, 2026-12-06: jornada com a portaria

Num portátil de desenvolvimento (AMD Ryzen 7 7840HS, 16 núcleos, 30 GB), com o `docker compose` da `main` num projeto à parte (api, worker, web, PostgreSQL, RabbitMQ, Mailpit e o simulador dos espaços), sem o Ollama e com a base de dados vazia no início. No mesmo portátil corria outro `docker compose`, com o Ollama. O cenário `capacity` correu logo a seguir ao `nfr`, com os dados que este deixou.

Sem o Ollama, o worker estava em modo degradado: todas as chamadas ao modelo falharam, o assistente respondeu com perguntas fixas e as sugestões saíram pelas regras (US-13). **Nem o tempo do assistente nem o do registo até à sugestão contam para o NFR-04 com o modelo.** Servem para confirmar o guião e ver como se porta o sistema com a jornada toda.

| Cenário | Utilizadores | p95 síncronos | p95 assistente | p95 registo até à sugestão | Sugestões a tempo | Erros | Pedidos/s | Resultados |
|---|---|---|---|---|---|---|---|---|
| `nfr` | 20 durante 2 min | 39 ms | 10 435 ms (sem modelo) | 18,3 s (máx. 30,4 s) | 78 de 78 | 0 % | 8,9 | [k6](../../perf/results/2026-12-06-17-10-nfr.json), [métricas](../../perf/results/2026-12-06-17-10-metrics.json) |
| `capacity` | até 100 | 42 ms | 10 471 ms (sem modelo) | 58,5 s (máx. 121,8 s) | 140 de 145 | 0 % | 20,9 | [k6](../../perf/results/2026-12-06-17-15-capacity.json), [métricas](../../perf/results/2026-12-06-17-15-metrics.json) |

"Sugestões a tempo" conta só os objetos cuja espera acabou antes do fim do teste. No `nfr` foram registados 82 objetos e no `capacity` 197: os restantes ainda esperavam quando o teste acabou e não entram no p95. No `capacity`, 5 sugestões não apareceram em 120 s. Não se verificou na base de dados se foram gravadas: no fim havia 13 857 sugestões por decidir, por isso podem ter ficado fora das 100 que a fila mostra. O p95 do `capacity` é então um limite superior.

O que se viu:
- os endpoints síncronos, já com o registo do objeto, o inventário, a fila das sugestões e a validação, ficaram com o p95 ≤ 50 ms na api, e o NFR-04 pede ≤ 500 ms;
- com 20 utilizadores, o p95 do registo até à sugestão (18,3 s) ficou abaixo dos 60 s; com até 100, ficou nos 58,5 s, mas este valor é um limite superior: pode incluir sugestões já gravadas que ficaram fora das 100 da fila;
- o worker fez 3292 chamadas ao modelo no `nfr` e 21 074 no `capacity`, todas falhadas, e o p95 de cada chamada ficou entre 10 e 20 s (o histograma só diz o bucket). São muitas mais do que as mensagens ao assistente: a correspondência pede ao modelo uma pontuação por cada par candidato, e os pares crescem com as perdas e os objetos em aberto;
- no `capacity`, a fila de eventos do worker chegou a 98 eventos à espera (0 na dead-letter), e no fim havia 13 857 sugestões gravadas para 281 objetos;
- no `capacity`, a api usou em média 0,34 núcleos e no máximo 346 MB, e o worker 0,12 núcleos e 423 MB; o atraso do event loop não passou de 28 ms.

**Onde está o gargalo:** continua a ser o modelo, agora também na correspondência. Sem modelo, cada chamada falha, mas com esta carga só ao fim de 10 a 20 s no p95, e o assistente e a correspondência esperam por isso. No ensaio de 2026-12-03, também com carga mas sem objetos registados nem correspondência, cada chamada falhava em ≤ 1 s (p95). Agora, com a correspondência a fazer milhares de chamadas, falham ao fim de 10 a 20 s. O porquê ainda não se sabe (suposição: as tentativas de ligação ficam em fila no worker). Com o modelo, cada par candidato é uma chamada que, nas medições manuais, leva vários segundos. Suposição, ainda por medir: com o modelo, o tempo do registo até à sugestão sobe com o número de pares, e é aí que os 60 s do NFR-04 ficam em risco. Falta medi-lo com o modelo e em produção (ver "O que falta").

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
