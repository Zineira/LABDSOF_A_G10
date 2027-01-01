# Demonstração do modo degradado

**Estado:** Rascunho · **Responsável:** Leonardo · **Última revisão:** 2027-01-01

Um guião para mostrar que o produto continua a funcionar quando a IA, o email ou o broker falham (EN-08, #67, e EN-19, #155). Cada passo diz o comando e o que se vê. As três falhas foram ensaiadas no PC a 2027-01-01, pelas páginas e com o dashboard aberto ([resultados](#ensaio-de-2027-01-01)). No [servidor de demonstração](11-deploy-no-servidor-de-demo.md) só se ensaiaram a IA e o email, a 2026-12-04.

| Falha | O que continua a funcionar | Requisito |
|---|---|---|
| A IA (Ollama) em baixo | O assistente faz perguntas fixas e o registo chega ao fim. A correspondência pontua com regras | NFR-03, US-13, ADR-001 |
| O email em baixo | O aviso fica na aplicação e o email espera numa fila. Quando o email volta, sai | NFR-03, US-17, ADR-005 |
| O broker (RabbitMQ) em baixo | O formulário, o inventário e o balcão respondem. Os eventos esperam no outbox da api e saem quando o broker volta, sem se perder nenhum | NFR-03, ADR-005 |

Em todas, o **formulário, o inventário e o balcão** continuam a funcionar até à entrega do objeto: é o que o NFR-03 pede.

## Antes de começar

**Onde correr os comandos:**

- No PC: na pasta `code/`, com `docker compose up -d`. Os comandos são os da tabela, sem mudanças.
- No servidor: `ssh azureuser@158.158.40.41`, depois `cd /srv/lostfound/current/code` e `alias dc='sudo -u deploy docker compose -f docker-compose.yml -f docker-compose.prod.yml'`. Nos passos, troca-se `docker compose` por `dc`, e o script corre com `sudo -u deploy sh scripts/demo/...`.

**Abrir em separadores:**

1. A aplicação: http://localhost:3000 no PC, ou https://158-158-40-41.sslip.io no servidor, com a [credencial partilhada](11-deploy-no-servidor-de-demo.md#credencial-partilhada). Entrar como **Marta Silva** (membro), porque os avisos vão para ela enquanto a perda não tiver dono.
2. O Mailpit, a caixa de correio de teste: http://localhost:8025 no PC. No servidor, abrir um túnel noutro terminal com `ssh -L 8025:localhost:8025 azureuser@158.158.40.41` e usar o mesmo endereço.
3. O [dashboard](10-logs-health-checks-e-metricas.md#dashboard): http://localhost:3003 no PC. No servidor, pelo túnel `-L 3003:localhost:3003`. Os valores demoram até cerca de 30 s a mudar.
4. Um terminal com os logs: `docker compose logs -f api worker`.

**No servidor, aquecer a IA** cerca de 1 minuto antes. A VM não tem GPU: o modelo demora a carregar da primeira vez, e o worker desiste ao fim de 30 s.

```sh
curl -s localhost:11434/api/generate -d '{"model":"qwen2.5:3b","prompt":"olá","stream":false}' >/dev/null
```

O servidor mantém o modelo carregado durante 24 h (`OLLAMA_KEEP_ALIVE` no `docker-compose.prod.yml`). Sem isso, o Ollama descarrega-o ao fim de 5 minutos sem uso, e a primeira pergunta seguinte cai no modo sem IA.

## 1. A IA em baixo

| # | Fazer | O que se vê |
|---|---|---|
| 1 | Com tudo ligado, escrever no assistente: «perdi o meu casaco preto ontem à tarde na sala B201» | O assistente percebe o objeto, o local e a hora de uma vez, e faz uma pergunta sobre os detalhes, escrita pelo modelo. No servidor, demora 10 a 45 s |
| 2 | `docker compose stop ollama` | — |
| 3 | Recarregar a página e escrever a mesma frase | O aviso «A IA não está disponível de momento: o assistente faz perguntas fixas.» e a pergunta fixa «Que objeto perdeste?». Responde em segundos. No log do worker: `Extração sem modelo` |
| 4 | Responder às perguntas: o objeto, o local, a hora e os detalhes | O assistente pergunta um campo de cada vez e mostra o resumo no fim: o registo chega ao fim sem IA |
| 5 | `docker compose start ollama` | Na mensagem seguinte, volta a usar a IA (depois do arranque a frio, ver acima) |

**A correspondência** também passa às regras quando a IA falha (`FallbackScorer`, US-13). Faz-se entre os passos 2 e 5, com o Ollama parado:

| # | Fazer | O que se vê |
|---|---|---|
| a | Como Marta, registar uma perda no formulário, por exemplo «Mochila roxa», na B201, ontem das 10:00 às 12:00 | A perda fica gravada, como de costume |
| b | Como Rosa Santos (vigilante), registar em **Registar objeto** uma «Mochila roxa» encontrada na B201, ontem às 12:30 | O objeto fica com o código `OBJ-…` e aparece no inventário |
| c | Abrir **Sugestões** | Segundos depois, a sugestão aparece com a percentagem e a marca «sem IA». No log do worker: `Pontuação sem IA` |

**No dashboard:** o painel **Modelo de IA** passa a laranja, «Modo sem IA», e volta a verde, «Disponível», depois do passo 5. Em **Disponibilidade ao longo do tempo** fica a marca vermelha da falha, na linha do modelo.

## 2. O email em baixo

O aviso parte quando o vigilante valida uma sugestão (US-14). Para isso é preciso ter duas sugestões na fila: a da secção 1 serve, e faz-se outra da mesma maneira. Sem tempo para as criar, o script `sh scripts/demo/suggestion-validated.sh` faz o mesmo que validar: põe um `SuggestionValidated` no outbox, com IDs inventados, por isso o aviso não leva a uma perda que exista.

| # | Fazer | O que se vê |
|---|---|---|
| 1 | Como Rosa, em **Sugestões**, carregar em **Validar e avisar o dono** | Em segundos, o email «Pode haver uma correspondência para o objeto que perdeste» chega ao Mailpit, e o aviso aparece em **Notificações** da Marta |
| 2 | `docker compose stop mailpit` | O Mailpit deixa de responder |
| 3 | Validar a outra sugestão | O aviso aparece logo em **Notificações**, mas o email não sai. No log da api: `falhou SuggestionValidated …, tentativa 1, vai para api.notifications.retry.1: MailError: O envio do email falhou` |
| 4 | Mostrar a fila: http://localhost:15672 (no servidor, pelo túnel `-L 15672:localhost:15672`), **Queues** | O evento está em `api.notifications.retry.1` ou `retry.2`, à espera da próxima tentativa |
| 5 | Antes de passarem 2 minutos: `docker compose start mailpit` | Na tentativa seguinte (5 s, 30 s ou 2 min depois da anterior), o email chega ao Mailpit. No log: `Aviso … enviado` |

Sem o Mailpit, cada tentativa pode demorar até cerca de 10 s a falhar (o tempo limite do SMTP).

**No dashboard:** não há um painel só para o email. Vê-se em **Entregas falhadas**, na linha `api.notifications · retry`, que sobe a cada tentativa. Quando o email volta, a linha deixa de subir, mas não desce: conta desde o arranque da api. A recuperação confirma-se no Mailpit e no log (ver o ponto em aberto 4).

**Se o email ficar em baixo mais tempo:** depois das tentativas de 5 s, 30 s e 2 min, o evento vai para a dead-letter queue `api.notifications.dlq`, com o erro no cabeçalho `x-error` ([eventos](02-publicar-e-consumir-eventos.md)). O aviso na aplicação fica, mas o email já não sai sozinho. Ver o ponto em aberto 2.

## 3. O broker em baixo

A api grava cada evento no outbox, na mesma transação dos dados (ADR-005). Um ciclo publica-os no broker a cada segundo. Sem broker, o ciclo para no primeiro erro e os eventos ficam na tabela `cases.outbox_events`, sem `published_at`. O script `scripts/demo/outbox.sh` mostra as métricas `event_broker_connected` e `outbox_pending_events` (EN-06) e os últimos cinco eventos do outbox. Só lê: não muda nada.

| # | Fazer | O que se vê |
|---|---|---|
| 1 | `sh scripts/demo/outbox.sh` | `event_broker_connected 1` e `outbox_pending_events 0`. Os eventos têm a hora em `published_at` |
| 2 | `docker compose stop rabbitmq` | No log da api e do worker: `Sem ligação ao broker: …`. O `/health` da api continua a responder |
| 3 | Como Marta, registar uma perda no formulário da página inicial | A perda fica gravada, como de costume. No log da api: `Outbox: eventos em espera (Error: Broker indisponível)`, uma só vez |
| 4 | Como Rosa Santos (vigilante): registar um objeto, ver o inventário, abrir o objeto no balcão, sem aviso, aprovar a posse e registar a entrega | O objeto fica com o código `OBJ-…` e aparece no inventário. O balcão mostra «Posse aprovada» e «Entrega registada» |
| 5 | `sh scripts/demo/outbox.sh` | `event_broker_connected 0` e um `outbox_pending_events` acima de 0. O `LostItemReported`, o `FoundItemRegistered` e o `ClaimDecided` aparecem com `à espera` |
| 6 | `docker compose start rabbitmq` | Segundos depois, no log da api: `Ligado ao broker` e `Outbox: a publicar outra vez`. No log do worker: `Ligado ao broker` |
| 7 | `sh scripts/demo/outbox.sh` | `event_broker_connected 1` e `outbox_pending_events 0`. Todos os eventos têm a hora em `published_at`, pela ordem em que foram gravados. Se a perda e o objeto forem parecidos, a sugestão aparece na fila do vigilante |

**No dashboard:** o painel **Broker** passa a vermelho, «Em baixo», e o **Eventos no outbox** a laranja, com o número de eventos. As **Dead-letter queues** dizem «Sem broker», porque não se conseguem ler. Depois do passo 6, tudo volta a verde, e o pico do outbox fica em **Eventos à espera**.

## No fim

```sh
docker compose up -d --wait
```

Tudo volta a ficar `healthy`. No servidor, confirmar também https://158-158-40-41.sslip.io/health.

## Ensaio de 2027-01-01

No PC, com a `main` e o `docker compose` completo num projeto à parte, com os containers limitados a 2 CPU e o modelo a 2 threads, para se aproximar da VM do servidor. Os passos correram num browser automático (Playwright), como Marta e como Rosa, com o dashboard aberto. Os tempos são deste PC: no servidor, a IA é mais lenta.

| Falha | O que se viu em baixo | O que se viu na recuperação |
|---|---|---|
| IA | O assistente respondeu em ~0,1 s com perguntas fixas (com a IA, 15 s) e a conversa chegou ao registo. Perda gravada em 71 ms, objeto em 79 ms, e a sugestão apareceu em ~2 s, «sem IA». Entrega registada no balcão | Modelo «Disponível» no dashboard 6 s depois do `start` |
| Email | O aviso apareceu na aplicação 1 s depois de validar. Duas tentativas falhadas no log e no dashboard. Perda gravada em 68 ms, objeto em 86 ms. Entrega registada no balcão | O email chegou 7 s depois do `start`, na terceira tentativa |
| Broker | Perda gravada em 70 ms, objeto em 83 ms. Entrega registada no balcão. 5 eventos `à espera` no outbox | Os 5 eventos saíram 3 s depois do `start`, pela ordem em que foram gravados. A sugestão apareceu aos 26 s. Outbox e dead-letter queues a 0 |

O NFR-03 fala também do **worker** em baixo. Com `docker compose stop worker`, a perda (70 ms), o objeto (86 ms) e a entrega no balcão funcionaram. O assistente é que não: responde «O assistente não respondeu. Tenta novamente ou usa o formulário da página inicial.» O evento ficou na fila do broker, e a sugestão apareceu 31 s depois do `start` do worker, «sem IA», porque o modelo acabava de arrancar e não respondeu a tempo.

## Pontos em aberto

1. Falta ensaiar o broker no servidor, e repetir lá a IA e o email com os passos novos (pelas páginas e com o dashboard). Parar serviços no servidor mexe na demonstração de todos, por isso combina-se a hora com a equipa.
2. O que vai para a dead-letter queue não volta a ser tentado sozinho. Para uma falha de email mais longa, falta uma forma de reenviar (por exemplo, mover as mensagens da `api.notifications.dlq` de volta para a fila na interface do RabbitMQ).
3. Na VM sem GPU, a IA demora 10 a 45 s por resposta. A VM é de CPU partilhada (série B): com muito uso seguido, fica mais lenta, e mais respostas passam o limite de 30 s e caem nas perguntas fixas.
4. O dashboard mostra quando o email falha, mas não mostra que voltou. Proposta, ainda não decidida: um painel com os avisos enviados, a partir das entregas com sucesso da `api.notifications`.
