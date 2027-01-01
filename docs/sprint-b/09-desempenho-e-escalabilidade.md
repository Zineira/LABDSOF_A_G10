# Desempenho e escalabilidade

**Estado:** Rascunho · **Responsável:** Francisco · **Última revisão:** 2027-01-01

Como se mede o desempenho do produto com carga (EV-06, #76), contra o [NFR-04](../sprint-a/08-nfrs.md): p95 dos endpoints síncronos ≤ 500 ms com 20 utilizadores em simultâneo, p95 da resposta do assistente ≤ 15 s, com uma pessoa de cada vez (era 5 s até 2027-01-01), e p95 entre o registo e a sugestão gravada ≤ 60 s.

## O que está feito

- Guião de carga em [`perf/journey.js`](../../perf/journey.js), para o [k6](https://k6.io). Antes da carga, entra com o login simulado como o membro e como o vigilante de teste (US-01), e todos os utilizadores virtuais usam essas duas sessões. Cada utilizador virtual faz a jornada principal, do lado do membro e do lado da portaria:
  1. abre a página inicial;
  2. regista uma perda pelo formulário, com o objeto, a sala e o intervalo de tempo (US-31), e lê o registo;
  3. como vigilante, regista o mesmo objeto, encontrado na mesma sala (US-08), e abre o inventário (US-26);
  4. como vigilante, vê a fila das sugestões a cada 2 s até aparecer a sugestão deste par (US-12, US-13), e valida-a (US-14);
  5. descreve a perda ao assistente em duas mensagens, com pausas como as de uma pessoa a escrever;
  6. vê o contador de notificações por ler, abre a página das notificações e a lista (US-17, US-18).
- Tempo do registo até à sugestão gravada: conta desde o pedido que regista o objeto até a sugestão aparecer na fila do vigilante. Fica na métrica `match_suggestion_duration`, com o limite do NFR-04 (p95 ≤ 60 s). Se a sugestão não aparecer em 120 s (`SUGGESTION_TIMEOUT_S`), conta os 120 s e a verificação "sugestão na fila" falha. Como a fila se vê a cada 2 s, o tempo medido pode ter até 2 s a mais. Cada utilizador virtual faz também de vigilante e vê a fila a cada 2 s, o que dá mais leituras da fila do que no uso real (suposição: poucos vigilantes ao mesmo tempo).
- A perda e o objeto de cada utilizador virtual levam uma marca só deles (por exemplo `ref3x12`), para a sugestão certa ser a mais provável da fila. A fila só mostra as 100 sugestões mais prováveis. O guião só valida a sugestão do próprio par, por isso as outras ficam por decidir e acumulam-se. Com muitas sugestões, uma já gravada pode ficar fora das 100 e o tempo medido fica acima do real.
- Recolha das métricas durante o teste em [`perf/metrics.mjs`](../../perf/metrics.mjs): corre o k6 e lê o `/metrics` da api e do worker (EN-06, [observabilidade](10-logs-health-checks-e-metricas.md)) a cada 5 s. No fim mostra, por serviço:
  - o CPU, a memória e o atraso do event loop;
  - as filas, a dead-letter queue e o outbox;
  - as chamadas ao modelo;
  - o tempo de cada rota no servidor, ordenado pelo tempo ocupado.

  Diz também quantas leituras do `/metrics` falharam em cada serviço, com o motivo da primeira, no ecrã e no JSON (`scrapes`). Se alguma falhou, os valores só contam as que correram bem: filas a 0 com leituras falhadas não querem dizer que as filas estiveram vazias.

  A rota com mais tempo ocupado, ou o serviço com mais CPU, é onde está o gargalo. O p95 de cada rota vem dos buckets do histograma, por isso diz-se como "≤ limite do bucket".
- Tempo do assistente com o modelo em [`perf/assistant.mjs`](../../perf/assistant.mjs) (#223): faz as conversas sintéticas do dataset, uma de cada vez, e dá o p50, o p95 e o máximo. Conta à parte as mensagens a que o modelo respondeu, as que só precisaram de regras e as que falharam. Fala com o worker e não grava nada, por isso corre sem login e sem mexer nos limites da US-23.
- Os limites do NFR-04 são thresholds do k6: o comando termina com erro se algum falhar. Um pedido com erro também conta, e o limite é menos de 1 % de erros.
- Dois cenários:
  - `nfr` (o padrão): 20 utilizadores durante 2 minutos, o que o NFR-04 pede;
  - `capacity`: sobe até 20, 50 e 100 utilizadores, para o relatório dizer até onde o ambiente aguenta.
- Só dados sintéticos: as perdas criadas acabam em "(teste de carga)" e os objetos têm "teste de carga" nos detalhes privados, para se poderem apagar depois.

## Como correr

Com o `docker compose` a correr, com `MOCK_LOGIN_ENABLED=true` na api (ou contra o ambiente de produção):

```sh
node perf/metrics.mjs -- k6 run perf/journey.js
node perf/metrics.mjs -- k6 run -e SCENARIO=capacity perf/journey.js
k6 run -e API_URL=https://... -e WEB_URL=https://... perf/journey.js
```

Só o tempo do assistente, com o modelo carregado (`curl http://localhost:3002/health` dá `"llm":"up"`):

```sh
node perf/assistant.mjs
```

**Antes de correr o k6, desligar os limites contra abuso** (US-23) no `.env`, com `LIMIT_IP_PER_MINUTE=0`, `LIMIT_CHAT_PER_MINUTE=0`, `LIMIT_CHAT_PER_DAY=0`, `LIMIT_CHAT_CONCURRENT=0` e `LIMIT_OPEN_LOST_REPORTS=0`, e reiniciar a api. O guião usa um só membro e um só IP para todos os utilizadores virtuais, e sem isto quase tudo dava `409` ou `429`. No fim, voltar a ligá-los.

O `k6 run` também corre sozinho, sem as métricas dos serviços. Fora do Docker, ou em produção, o endereço do `/metrics` muda-se com `API_METRICS` e `WORKER_METRICS`. Em produção, o `/metrics` só se lê na rede interna.

O resumo completo do k6 fica em `perf/results/<data>-<cenário>.json` e o das métricas em `perf/results/<data>-metrics.json`. No ecrã aparece o p95 de cada tipo de pedido, com OK ou FALHA, e o resumo de cada serviço.

Para apagar o que o teste criou (avisos, sugestões, objetos e perdas, por esta ordem):

```sql
DELETE FROM cases.notifications WHERE dedup_key IN (
  SELECT 'MATCH_FOUND:' || s.id FROM cases.match_suggestions s
  JOIN cases.lost_item_reports l ON l.id = s.lost_report_id
  WHERE l.description LIKE '%(teste de carga)');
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
| Medir o p95 entre o registo e a sugestão gravada (≤ 60 s) com o modelo e em produção | O guião já o mede (ver "Ensaio local, 2026-12-06"), mas só correu num portátil e sem o modelo: as sugestões saíram pelas regras, depois de a IA falhar | Modelo no ambiente onde se corre o teste; correr em produção (linha de baixo) |
| Juntar o balcão à jornada | O guião ainda não abre o caso no balcão nem confirma a posse e a entrega (US-20, US-21) | — |
| Medir o assistente no servidor de demonstração, uma pessoa de cada vez | Só foi medido num PC (ver "Assistente com o modelo, 2027-01-01"). A VM tem menos CPU, e o [guião da app sem IA](13-app-sem-ia.md) fala em 10 a 45 s: pode não cumprir os 15 s | Acesso ao servidor, com o túnel de SSH para a porta 3002 |
| Medir o assistente com o modelo a responder, com carga | Nos ensaios com carga o worker estava sem modelo (modo degradado). Num teste manual, com o modelo, uma resposta já demorou 16 s (ver "Medições manuais") | Modelo no ambiente onde se corre o teste |
| Medir o tempo real do registo até à sugestão com a fila cheia | O tempo do `capacity` é um limite superior, por causa do corte nas 100 sugestões da fila. Falta medi-lo na base de dados (`match_suggestions.created_at` menos `found_items.created_at`) antes de apagar os dados, ou rejeitar no guião as sugestões cruzadas | — |
| Correr no ambiente de produção, guardar os resultados aqui e dizer até quantos utilizadores aguenta | O deploy contínuo (EN-03) já está na `main`, mas o teste ainda não correu lá | — |

## Resultados

Ainda sem resultados no ambiente de produção.

### Assistente com o modelo, 2027-01-01

Num PC com um i5-10400F (12 threads), sem usar a GPU, com o `docker compose` e 8 GB de memória para o Docker. As 40 conversas sintéticas do dataset, uma de cada vez, com o `perf/assistant.mjs` e o modelo já carregado ([resultados](../../perf/results/2027-01-01-22-07-assistant.json)).

| Mensagens | Quantas | p50 | p95 | Máximo |
|---|---|---|---|---|
| Com o modelo, todas | 74 | 3,2 s | **12,9 s** | 14,3 s |
| Frase completa, com duas chamadas ao modelo | 17 | 9,1 s | 14,3 s | 14,3 s |
| Com uma chamada ao modelo | 57 | 2,8 s | 4,9 s | 5,3 s |
| Só com regras | 45 | 0,01 s | 0,05 s | 0,06 s |

- **Onde se gasta o tempo:** uma frase completa («perdi o meu casaco verde ontem à tarde na F201») chama o modelo duas vezes, uma para a perceber e outra para escrever a pergunta dos detalhes.
- **Porque demora:** o modelo corre em CPU, sem GPU.
- **Logo depois de arrancar é mais lento:** na primeira medição, com 10 conversas, as duas primeiras frases demoraram 21,7 s e 15,5 s ([resultados](../../perf/results/2027-01-01-21-56-assistant.json)). O porquê não se verificou.
- **Memória:** com 2 GB para o Docker, o modelo não cabe (precisa de 2,2 GB) e falhou sempre aos 30 s. O assistente fez as 10 conversas até aos detalhes só com as regras.
- **Nos ficheiros:** foram feitos antes de uma correção no worker, e contam como `rules` as mensagens em que o modelo respondeu com uma pergunta que não servia. A tabela já as conta como respostas com o modelo (são as `rules` acima de 1 s).

**Os 5 s do NFR-04 não foram cumpridos:**

| Onde | p95 com o modelo | Limite inicial (5 s) | Limite revisto (15 s) |
|---|---|---|---|
| PC, i5-10400F | 12,9 s | Não cumpre | Cumpre |
| Servidor de demonstração | Por medir | Por medir | Por medir |

O limite de 15 s foi escolhido depois destas medições e não muda a conclusão sobre o inicial. Para chegar aos 5 s era preciso uma GPU, outro modelo ou dar menos trabalho à IA, e a proposta é manter a IA e avisar quem espera.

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

**Onde está o gargalo:** no assistente. No cenário `capacity`, o `POST /chat` ocupou 181 s dos 191 s que a api passou a responder, e esse tempo é passado à espera do worker, que por sua vez espera pelo modelo. Mesmo sem modelo, cada chamada só falha depois de tentar ligar-se ao Ollama (p95 ≤ 1 s). As medições manuais com o modelo (abaixo) confirmam-no: uma só resposta do assistente demorou 16 s, sem carga nenhuma, contra os 5 s que o NFR-04 pedia. É aí que o ambiente parte, antes da api e da base de dados. Falta medir quanto piora com 20 utilizadores (ver "O que falta").

### Medições manuais, 2026-12-04

Num portátil de desenvolvimento, com o `docker compose` e o Ollama, uma pessoa de cada vez, sem k6. Registadas na #223. Não são um p95 com carga, mas já mostram onde o NFR-04 não se cumpria. O limite do assistente era então de 5 s.

| O quê | Tempo | NFR-04 |
|---|---|---|
| Resposta do assistente, com o modelo já carregado | 16 s | p95 ≤ 5 s: não cumpre |
| Resposta do assistente, com o modelo a frio | 30 s, e depois passa às perguntas fixas (`TimeoutError` no worker) | p95 ≤ 5 s: não cumpre |
| Do registo do objeto até à sugestão gravada | 20 a 30 s | p95 ≤ 60 s: cumpre, sem carga |

A #223 mudou o que se podia mudar sem trocar de modelo:
- o worker insiste até o modelo estar na memória. Antes tentava uma vez, no arranque, e se o Ollama ainda não respondesse a primeira pessoa é que esperava;
- enquanto o modelo carrega, ou depois de falhar numa mensagem, o assistente não espera por ele: usa as regras;
- uma resposta que só tem um local do catálogo ou uma hora («na B204, ontem à tarde») não passa pelo modelo;
- ao fim de 5 s, a página diz que está a demorar e dá o link do formulário.

O resultado está em "Assistente com o modelo, 2027-01-01". Nem assim se cumprem os 5 s. O limite do NFR-04 foi revisto para 15 s.
