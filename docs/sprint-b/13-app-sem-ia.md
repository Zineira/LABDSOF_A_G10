# Demonstração do modo degradado

**Estado:** Rascunho · **Responsável:** Leonardo · **Última revisão:** 2026-12-06

Um guião para mostrar que o produto continua a funcionar quando a IA, o email ou o broker falham (EN-08, #67, e EN-19, #155). Cada passo diz o comando e o que se vê. A IA e o email foram ensaiados a 2026-12-04, no PC e no [servidor de demonstração](11-deploy-no-servidor-de-demo.md). O broker só foi ensaiado em parte, no PC (ver a [secção 3](#3-o-broker-em-baixo)).

| Falha | O que continua a funcionar | Requisito |
|---|---|---|
| A IA (Ollama) em baixo | O assistente faz perguntas fixas e o registo chega ao fim. A correspondência pontua com regras | NFR-03, US-13, ADR-001 |
| O email em baixo | O aviso fica na aplicação e o email espera numa fila. Quando o email volta, sai | NFR-03, US-17, ADR-005 |
| O broker (RabbitMQ) em baixo | O formulário, o inventário e o balcão respondem. Os eventos esperam no outbox da api e saem quando o broker volta, sem se perder nenhum | NFR-03, ADR-005 |

## Antes de começar

**Onde correr os comandos:**

- No PC: na pasta `code/`, com `docker compose up -d`. Os comandos são os da tabela, sem mudanças.
- No servidor: `ssh azureuser@158.158.40.41`, depois `cd /srv/lostfound/current/code` e `alias dc='sudo -u deploy docker compose -f docker-compose.yml -f docker-compose.prod.yml'`. Nos passos, troca-se `docker compose` por `dc`, e o script corre com `sudo -u deploy sh scripts/demo/...`.

**Abrir em separadores:**

1. A aplicação: http://localhost:3000 no PC, ou https://158-158-40-41.sslip.io no servidor, com a [credencial partilhada](11-deploy-no-servidor-de-demo.md#credencial-partilhada). Entrar como **Marta Silva** (membro), porque os avisos vão para ela enquanto a perda não tiver dono.
2. O Mailpit, a caixa de correio de teste: http://localhost:8025 no PC. No servidor, abrir um túnel noutro terminal com `ssh -L 8025:localhost:8025 azureuser@158.158.40.41` e usar o mesmo endereço.
3. Um terminal com os logs: `docker compose logs -f api worker`.

**No servidor, aquecer a IA** cerca de 1 minuto antes. A VM não tem GPU: o modelo demora a carregar da primeira vez. O worker carrega-o ao arrancar e, até lá, o assistente usa as regras; `curl -s localhost:3002/health` dá `"llm":"up"` quando está pronto. Se der `"cold"`:

```sh
curl -s localhost:11434/api/generate -d '{"model":"qwen2.5:3b","prompt":"olá","stream":false}' >/dev/null
```

O servidor mantém o modelo carregado durante 24 h (`OLLAMA_KEEP_ALIVE` do worker e do Ollama, no `docker-compose.prod.yml`). Sem isso, o Ollama descarrega-o ao fim de 5 minutos sem uso, e a primeira pergunta seguinte cai no modo sem IA.

## 1. A IA em baixo

| # | Fazer | O que se vê |
|---|---|---|
| 1 | Com tudo ligado, escrever no assistente: «perdi o meu casaco preto ontem à tarde na sala B201» | O assistente percebe o objeto, o local e a hora de uma vez, e faz uma pergunta sobre os detalhes, escrita pelo modelo. No servidor, demora 10 a 45 s |
| 2 | `docker compose stop ollama` | — |
| 3 | Recarregar a página e escrever a mesma frase | O aviso «A IA não está disponível de momento: o assistente faz perguntas fixas.» e a pergunta fixa dos detalhes, sem a cor. As regras tiraram o objeto, o local e a hora da frase, por isso não os volta a pedir (#223). Responde em segundos. No log do worker: `Extração sem modelo` |
| 4 | Responder aos detalhes | O assistente mostra o resumo: o registo chega ao fim sem IA. Com uma frase incompleta («perdi o casaco»), pergunta o que falta, um campo de cada vez |
| 5 | `docker compose start ollama` | Na mensagem seguinte, volta a usar a IA (depois do arranque a frio, ver acima) |

**A correspondência** também passa às regras quando a IA falha (`FallbackScorer`, US-13): a sugestão fica marcada como «sem IA». Ainda não se vê na aplicação, porque o consumo dos eventos e as sugestões (#198, #199 e #201) não estão na `main`. Até lá, mostra-se com os testes:

```sh
pnpm --filter worker exec vitest run scoring
```

O teste `FallbackScorer › falls back to the rules, marked as such, when the AI fails` é este caso.

## 2. O email em baixo

O aviso parte quando o vigilante valida uma sugestão (US-14). Enquanto essa parte não estiver na `main`, o script `scripts/demo/suggestion-validated.sh` faz o mesmo: põe um `SuggestionValidated` no outbox, com IDs inventados.

| # | Fazer | O que se vê |
|---|---|---|
| 1 | `sh scripts/demo/suggestion-validated.sh` | `Sugestão validada (… caso CASO-…)`. Em segundos, o email «Pode haver uma correspondência para o objeto que perdeste» chega ao Mailpit, e o aviso aparece em **Notificações** |
| 2 | `docker compose stop mailpit` | O Mailpit deixa de responder |
| 3 | `sh scripts/demo/suggestion-validated.sh` | O aviso aparece logo em **Notificações**, mas o email não sai. No log da api: `falhou SuggestionValidated …, tentativa 1, vai para api.notifications.retry.1: MailError: O envio do email falhou` |
| 4 | Mostrar a fila: http://localhost:15672 (no servidor, pelo túnel `-L 15672:localhost:15672`), **Queues** | O evento está em `api.notifications.retry.1` ou `retry.2`, à espera da próxima tentativa |
| 5 | Antes de passarem 2 minutos: `docker compose start mailpit` | Na tentativa seguinte (5 s, 30 s ou 2 min depois da anterior), o email chega ao Mailpit. No log: `Aviso … enviado` |

No ensaio, o Mailpit voltou aos 13 s e o email saiu na segunda tentativa. Sem o Mailpit, cada tentativa demora cerca de 10 s a falhar (o tempo limite do SMTP).

**Se o email ficar em baixo mais tempo:** depois das tentativas de 5 s, 30 s e 2 min, o evento vai para a dead-letter queue `api.notifications.dlq`, com o erro no cabeçalho `x-error` ([eventos](02-publicar-e-consumir-eventos.md)). O aviso na aplicação fica, mas o email já não sai sozinho. Ver o ponto em aberto 2.

## 3. O broker em baixo

A api grava cada evento no outbox, na mesma transação dos dados (ADR-005). Um ciclo publica-os no broker a cada segundo. Sem broker, o ciclo para no primeiro erro e os eventos ficam na tabela `cases.outbox_events`, sem `published_at`. O script `scripts/demo/outbox.sh` mostra as métricas `event_broker_connected` e `outbox_pending_events` (EN-06) e os últimos cinco eventos do outbox. Só lê: não muda nada.

| # | Fazer | O que se vê |
|---|---|---|
| 1 | `sh scripts/demo/outbox.sh` | `event_broker_connected 1` e `outbox_pending_events 0`. Os eventos têm a hora em `published_at` |
| 2 | `docker compose stop rabbitmq` | No log da api e do worker: `Sem ligação ao broker: …`. O `/health` da api continua a responder |
| 3 | Como Marta, registar uma perda no formulário da página inicial | A perda fica gravada, como de costume. No log da api: `Outbox: eventos em espera (Error: Broker indisponível)`, uma só vez |
| 4 | Como Rosa Santos (vigilante): registar um objeto, ver o inventário e abrir o objeto no balcão, sem aviso | O objeto fica `IN_CUSTODY`, com o código `OBJ-…`, aparece no inventário e abre no balcão |
| 5 | `sh scripts/demo/outbox.sh` | `event_broker_connected 0` e `outbox_pending_events 2`. O `LostItemReported` e o `FoundItemRegistered` aparecem com `à espera` |
| 6 | `docker compose start rabbitmq` | Segundos depois, no log da api: `Ligado ao broker` e `Outbox: a publicar outra vez`. No log do worker: `Ligado ao broker` |
| 7 | `sh scripts/demo/outbox.sh` | `event_broker_connected 1` e `outbox_pending_events 0`. Os dois eventos têm a hora em `published_at`, pela ordem em que foram gravados |

Os passos 2 a 7 são o comportamento esperado pelo código. Ainda não foram ensaiados pelas páginas da web (ver o ponto em aberto 3).

**Ensaio a 2026-12-06, no PC, só com a api e o worker:** com o broker parado, um evento novo ficou `à espera` (`outbox_pending_events 1`, `event_broker_connected 0`). Depois do `docker compose start rabbitmq`, saiu (`outbox_pending_events 0`, `event_broker_connected 1`, `published_at` preenchido). O passo 1 foi confirmado com o script no mesmo dia.

## No fim

```sh
docker compose up -d --wait
```

Tudo volta a ficar `healthy`. No servidor, confirmar também https://158-158-40-41.sslip.io/health.

## Pontos em aberto

1. A correspondência sem IA só se vê nos testes, até o #198, o #199 e o #201 entrarem na `main`. Depois, acrescenta-se um passo: parar o Ollama, registar uma perda e um objeto parecidos, e ver a sugestão «sem IA» na página do vigilante.
2. O que vai para a dead-letter queue não volta a ser tentado sozinho. Para uma falha de email mais longa, falta uma forma de reenviar (por exemplo, mover as mensagens da `api.notifications.dlq` de volta para a fila na interface do RabbitMQ).
3. O passo do broker ainda não foi ensaiado no servidor, nem pelas páginas da web: só no PC, com um evento e o script.
4. O [dashboard](10-logs-health-checks-e-metricas.md#dashboard) (EN-10) mostra as três falhas e a recuperação, mas este guião ainda não foi ensaiado com ele aberto (EN-19).
5. Na VM sem GPU, a IA demora 10 a 45 s por resposta. A VM é de CPU partilhada (série B): com muito uso seguido, fica mais lenta, e mais respostas passam o limite de 30 s e caem nas perguntas fixas.
