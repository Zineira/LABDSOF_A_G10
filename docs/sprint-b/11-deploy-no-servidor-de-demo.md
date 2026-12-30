# Deploy no servidor de demonstração

**Estado:** Rascunho · **Responsável:** Leonardo · **Última revisão:** 2026-12-27

Como a aplicação chega a um servidor acessível por HTTPS, como se configura e como se volta atrás (EN-03.1, #127, e EN-03.2, #128). Segue o [ADR-008](../adr/ADR-008-deployment-e-ci-cd.md): Docker Compose num único servidor, imagens marcadas com o commit e rollback para a imagem anterior.

**Endereço:** https://158-158-40-41.sslip.io

## O que está feito

- **Servidor:** uma VM na Azure com o mesmo `docker compose` do desenvolvimento, mais o `docker-compose.prod.yml`.
- **HTTPS (EN-03.2):** um proxy Caddy à frente da web. Pede o certificado à Let's Encrypt, renova-o e redireciona o HTTP para HTTPS. Com HTTPS, o cookie da sessão sai com `Secure` ([ADR-007](../adr/ADR-007-autenticacao.md)).
- **Só o proxy fica exposto**, nas portas 80 e 443. A web, a api, o worker, a base de dados, o broker, o Mailpit e o Ollama só escutam na própria máquina. A firewall da Azure só deixa entrar as portas 22, 80 e 443.
- **Credencial partilhada (#254):** o proxy pede um utilizador e uma password antes de qualquer página ([a quem a pedir](#credencial-partilhada)).
- **Cabeçalhos de segurança (#255):** as páginas não abrem dentro de outro site (`frame-ancestors 'none'`), e as respostas da aplicação não dizem que software corre no servidor.
- **Deploy contínuo (EN-03.1):** quando o CI passa num push para a `main`, o workflow `Deploy` copia esse commit para o servidor, constrói as imagens, arranca tudo e faz um smoke test. Um push só com documentação (`docs/`, ficheiros `.md` e modelos de issues) não corre o CI e, por isso, também não faz deploy.
- **Imagens marcadas com o commit:** `lostfound-web:<commit>`, `lostfound-api:<commit>` e as outras. O servidor guarda as últimas 5 versões para o rollback.
- **Volta sozinho atrás:** se a versão nova não ficar saudável, o script de deploy volta a pôr a anterior a correr e o workflow falha.
- **Arranque automático:** os containers voltam a arrancar depois de uma falha ou de a VM reiniciar.

## O servidor

| | |
|---|---|
| Fornecedor | Azure for Students: crédito de estudante (91 US$ disponíveis, válido até 21/11/2027), sem cartão ([porquê](#porquê-a-azure)) |
| Máquina | `Standard_B2s_v2`: 2 vCPU, 8 GB de RAM, mais 4 GB de swap |
| Disco | 64 GB SSD (Standard) |
| Região | Spain Central (a subscrição de estudante só deixa usar algumas regiões) |
| Sistema | Ubuntu 24.04, Docker e Docker Compose |
| Custo | ≈ 0,09 US$ por hora ligada, mais o disco e o IP. Ligada todo o mês, ≈ 80 US$ |

O crédito dá para cerca de um mês com a VM sempre ligada. Por isso, a VM desliga-se sozinha à meia-noite e, fora das semanas de avaliação, fica desligada. Para a ligar: portal da Azure → Máquinas virtuais → `lostfound-prod` → **Iniciar**. O IP não muda, porque é estático. Com a VM desligada, o disco e o IP continuam a ser pagos (≈ 9 US$ por mês).

O custo de operação real, com um fornecedor pago, continua a ser o do [doc 07](../sprint-a/07-operating-costs.md). Este servidor só serve para a demonstração e para os testes da equipa.

### Porquê a Azure

| Opção | Porque não |
|---|---|
| PaaS gratuitos (Render, Railway, Fly.io) | O Ollama precisa de vários GB de RAM ([ADR-008](../adr/ADR-008-deployment-e-ci-cd.md)) |
| Oracle Cloud Always Free (4 vCPU, 24 GB) | O registo falhou várias vezes, na verificação do cartão |
| Google Cloud (crédito de 300 US$) | O período experimental da conta já tinha sido usado |
| Hetzner CX33 (≈ 9 € por mês) | É pago; fica como referência para a produção |

O nome `158-158-40-41.sslip.io` é grátis: o sslip.io responde com o IP que está no nome. Assim, a Let's Encrypt consegue emitir o certificado sem comprarmos um domínio.

## Como funciona o deploy

```text
push na main → CI (lint, build, testes, smoke test) → workflow Deploy
  1. git archive do commit → /srv/lostfound/releases/<commit> no servidor
  2. scripts/deploy/deploy.sh <commit>
     - liga o .env do servidor à versão
     - docker compose build (imagens marcadas com o commit)
     - docker compose up: as migrações correm antes da api e do worker
     - espera que o proxy e o worker fiquem saudáveis
     - aponta /srv/lostfound/current para esta versão
  3. smoke test: https://…/health e o cabeçalho frame-ancestors, o 401 sem a credencial
     partilhada, e a página de login vista de dentro do servidor
```

Também se pode correr à mão: no GitHub, **Actions → Deploy → Run workflow**, escolhendo o branch.

No servidor:

```text
/srv/lostfound/
  shared/.env         configuração e segredos (só existe aqui)
  releases/<commit>/  o código de cada versão guardada
  current →           a versão que está a correr
  releases.log        quando cada versão entrou
  backups/            backups da base de dados (EN-11, ver 12-backup-e-reposicao-da-bd.md)
```

## Configuração por ambiente

O `docker-compose.yml` é igual em todo o lado. O que muda está no `.env`:

| Variável | Desenvolvimento | Servidor |
|---|---|---|
| `SITE_ADDRESS` | não existe | `158-158-40-41.sslip.io` (o nome do certificado) |
| `APP_URL` | `http://localhost:3000` | `https://158-158-40-41.sslip.io` |
| `POSTGRES_PASSWORD`, `RABBITMQ_PASSWORD`, `AUTH_SECRET` | os do `.env.example` | gerados no servidor com `openssl rand` |
| `MATCHING_DB_PASSWORD` | a do `.env.example` | gerada no servidor com `openssl rand`. É a password do utilizador `matching_worker`, que o worker usa para só aceder ao schema `matching` (EN-14). O `migrate-worker` cria-o |
| `BACKUP_DIR` | volume `db-backups` | `/srv/lostfound/backups` (só o root lê) |
| `MOCK_LOGIN_ENABLED` | `true` | `true` (ver abaixo) |
| `DEMO_USER`, `DEMO_PASSWORD_HASH` | não existem | a [credencial partilhada](#credencial-partilhada); a password só em hash bcrypt, entre plicas |

O `.env` do servidor está em `/srv/lostfound/shared/.env`, com permissões `600`. Não está no git, nem nos secrets do GitHub: o workflow não precisa de o ler.

Quando um PR junta uma variável obrigatória ao `docker-compose.yml`, o autor pede ao Leonardo, que hoje é o único com acesso de administração ao servidor (utilizador `azureuser`), para a pôr neste `.env` antes do merge. O valor é gerado no servidor. Senão, o deploy dessa versão falha e o servidor fica na anterior. Aconteceu a 6/12 com o `MATCHING_DB_PASSWORD` (EN-14, #221).

### Segredos

| Segredo | Onde | Para quê |
|---|---|---|
| Passwords da base de dados (também a do utilizador do worker) e do RabbitMQ, `AUTH_SECRET` | `.env` do servidor | Gerados no servidor; nunca saíram dele |
| `DEPLOY_SSH_KEY` | Secret do repositório no GitHub | A chave privada com que o workflow entra no servidor, como o utilizador `deploy`. A chave pública está no `authorized_keys` desse utilizador |
| Credencial partilhada da demo | Em hash no `.env` do servidor; a password está com o Leonardo | Para abrir o site ([abaixo](#credencial-partilhada)) |
| Chave de administração da VM | Com quem a criou | Para a operação à mão (utilizador `azureuser`) |

O utilizador `deploy` não tem `sudo`, mas está no grupo `docker`, o que na prática dá acesso de administrador à máquina. Por isso a chave do workflow só existe nos secrets do GitHub.

O SSH só aceita chave, para os dois utilizadores (`PasswordAuthentication no`). Visto de fora a 2026-12-27: sem chave, o servidor responde `Permission denied (publickey)` e não oferece a password.

### Login simulado

Ainda não há login institucional. Para a demonstração, o servidor tem `MOCK_LOGIN_ENABLED=true`: quem passa a [credencial partilhada](#credencial-partilhada) entra com qualquer papel. O [doc 12](../sprint-a/12-security-and-privacy.md) (T-11) aceita a flag num ambiente de demonstração, e este servidor é só isso. Até haver SSO:

- não se põem dados pessoais reais no servidor;
- a api regista um aviso no arranque, porque a flag está ligada;
- os emails ficam no Mailpit do servidor e não saem para fora.

### Credencial partilhada

O browser pede um utilizador e uma password antes de mostrar qualquer página. É a mesma credencial para a equipa e para os docentes, e **pede-se ao Leonardo**. Não se escreve no git, nas issues nem nos PRs. Só o `/health` da web abre sem ela.

Para a definir ou mudar, no servidor:

1. Gerar o hash: `sudo docker run --rm -it caddy:2-alpine caddy hash-password`. O comando pergunta a password, que assim não fica no histórico.
2. Pôr as duas linhas no `/srv/lostfound/shared/.env`, com o hash entre plicas, porque tem cifrões:

   ```sh
   DEMO_USER=demo
   DEMO_PASSWORD_HASH='<hash>'
   ```

3. Fazer o deploy (Actions → Deploy → Run workflow), para o proxy arrancar com os valores novos.

Sem as duas variáveis, o deploy falha e o servidor fica na versão anterior.

## Rollback

O deploy já volta atrás sozinho se a versão nova não arrancar. Para voltar atrás à mão, por exemplo quando a versão arranca mas tem um erro:

```sh
ssh -i <chave de administração> azureuser@158.158.40.41
sudo -u deploy sh /srv/lostfound/current/code/scripts/deploy/rollback.sh             # lista as versões
sudo -u deploy sh /srv/lostfound/current/code/scripts/deploy/rollback.sh <commit>    # volta a essa versão
```

Sem o `-i`, o servidor responde `Permission denied (publickey)`, a não ser que a chave já esteja na pasta `.ssh`. A chave está com quem criou a VM ([Segredos](#segredos)).

O rollback usa as imagens já construídas, por isso demora cerca de meio minuto. Os containers da aplicação são criados de novo, e o site pode ficar em baixo durante parte desse tempo. Não desfaz migrações: dentro de um sprint, as migrações só acrescentam ([ADR-008](../adr/ADR-008-deployment-e-ci-cd.md)), e a versão anterior funciona com a base de dados atual. Se a versão já não estiver guardada, faz-se o deploy desse commit pelo workflow.

Depois do rollback, confirmar que ficou bem:

```sh
tail -n 1 /srv/lostfound/releases.log                  # a última linha é o commit escolhido
dc images api web worker                               # a coluna TAG é o commit escolhido
curl -s localhost:3001/health                          # {"status":"ok","database":"up"}
```

O `dc` é o atalho da [Operação](#operação). O `releases.log` só mostra o que o script escreveu; a tag das imagens mostra o que está mesmo a correr. O `/health` da web não serve para isto: responde sempre `ok`, seja qual for a versão.

Ver também o estado com `dc ps`: todos os serviços com healthcheck em `healthy`. O `proxy` não tem healthcheck e aparece só `Up`. Os que terminam sozinhos (`migrate`, `migrate-worker`, `ollama-pull`) só aparecem com `dc ps -a`, como `Exited (0)`.

Depois do rollback, o próximo merge na `main` faz o deploy normal.

**Ensaio do rollback:** feito no servidor a 2026-12-27, pelo Leonardo, logo depois do deploy da `3e7dbfb83ed5` (#295).

| Passo | Fim (UTC) | Duração | Resultado |
|---|---|---|---|
| Voltar à versão anterior, `fd8bea028884` | 17:52:11 | 34,5 s | api, web e worker com a tag `fd8bea028884` e `healthy`; api com `"database":"up"`; `/login` a responder `200` de fora |
| Voltar à versão atual, `3e7dbfb83ed5` | 17:56:44 | 32,0 s | O mesmo, com a tag `3e7dbfb83ed5` |

Entre as duas versões só mudaram dependências, sem migrações. Por isso, este ensaio não prova o rollback de uma versão que tenha acrescentado migrações. Também não se mediu quanto tempo o site esteve em baixo.

**A credencial partilhada também volta atrás.** O Caddyfile faz parte de cada versão: voltar a uma versão anterior à #254 deixa o site outra vez aberto a toda a internet, até ao deploy seguinte.

### Não voltar a antes da 42268a6

O merge 42268a6 (#205) passou o RabbitMQ da 4.3.8 para a 4.4.0. A 4.4 muda o formato das filas clássicas no volume `rabbitmq-data` e, segundo a review da #205, a 4.3 não arranca com esse volume. Por isso, o rollback não pode voltar a uma versão anterior à 42268a6: o broker deixa de arrancar.

Se for mesmo preciso voltar a essa versão (no servidor, como `deploy`, em `/srv/lostfound/current/code`):

| Passo | O que se faz |
|---|---|
| 1. Backup | `docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm db-backup --once` ([backup antes de mudar de versão](#backup-antes-de-mudar-de-versão)) |
| 2. Parar e remover o broker | `docker compose -f docker-compose.yml -f docker-compose.prod.yml rm -sf rabbitmq` |
| 3. Apagar o volume | `docker volume rm lost-and-found_rabbitmq-data` |
| 4. Rollback | `sh scripts/deploy/rollback.sh <commit>`; a 4.3 cria um volume novo. Só funciona se a versão estiver entre as 5 guardadas; senão, faz-se o deploy desse commit pelo workflow |

Os eventos por publicar não se perdem: estão no outbox, que está na base de dados ([02-publicar-e-consumir-eventos.md](02-publicar-e-consumir-eventos.md)), e a api publica-os quando o broker voltar. Perdem-se as mensagens que já tinham saído do outbox e ainda estavam nas filas, por consumir.

### Backup antes de mudar de versão

Um deploy que muda a versão do RabbitMQ ou do PostgreSQL só se faz depois de um backup da base de dados. No servidor, como `deploy`, em `/srv/lostfound/current/code`:

```sh
docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm db-backup --once
```

Como se repõe está no [12-backup-e-reposicao-da-bd.md](12-backup-e-reposicao-da-bd.md). Uma mudança destas pode não ter volta pelo `rollback.sh`, como a 4.4 do RabbitMQ.

## Operação

Os comandos correm no servidor, na pasta da versão atual, como o utilizador `deploy`:

```sh
ssh azureuser@158.158.40.41
cd /srv/lostfound/current/code
alias dc='sudo -u deploy docker compose -f docker-compose.yml -f docker-compose.prod.yml'
```

O `dc` não define a versão (`RELEASE`). Serve para ver o estado, ler logs e arrancar as dependências (`ollama`, `mailpit`, `rabbitmq`). Para arrancar a api, a web ou o worker, usar o `deploy.sh` ou o `rollback.sh`, não o `dc up`: sem `RELEASE`, o Compose procura as imagens `:local`.

No PC, na pasta `code/`, os mesmos comandos funcionam com `docker compose` no lugar de `dc`.

| Para… | Comando |
|---|---|
| Ver o estado | `dc ps` (cada serviço com healthcheck mostra `healthy` ou `unhealthy`); `dc ps -a` mostra também os parados |
| Ver os logs | `dc logs -f api worker` (ou outro serviço: `ollama`, `mailpit`, `rabbitmq`, `proxy`, `db-backup`) |
| Seguir um pedido | `dc logs api worker \| grep <correlation ID>` |
| Ver os emails enviados | `ssh -L 8025:localhost:8025 azureuser@158.158.40.41` e abrir http://localhost:8025 |
| Ver as filas e as dead-letter queues | `ssh -L 15672:localhost:15672 azureuser@158.158.40.41` e abrir http://localhost:15672 |
| Ver as versões | `cat /srv/lostfound/releases.log` |

### Logs, métricas e dashboard

| O quê | Onde | Detalhe |
|---|---|---|
| Logs | `dc logs <serviço>` | A api e o worker escrevem uma linha JSON por registo, com o `correlationId` ([10-logs-health-checks-e-metricas.md](10-logs-health-checks-e-metricas.md#logs)) |
| Health checks | `curl -s localhost:3001/health` (api), `curl -s localhost:3002/health` (worker), https://158-158-40-41.sslip.io/health (web) | O Docker chama-os a cada 10 s; o `dc ps` mostra o resultado |
| Métricas | `curl -s localhost:3001/metrics` (api), `curl -s localhost:3002/metrics` (worker) | Formato do Prometheus, só na própria máquina ([lista das métricas](10-logs-health-checks-e-metricas.md#métricas)) |
| Dashboard | `ssh -L 3003:localhost:3003 azureuser@158.158.40.41` e abrir http://localhost:3003 | Os SLIs numa página, com o Prometheus e o Grafana ([o que diz cada painel](10-logs-health-checks-e-metricas.md#dashboard)) |

Para ver só uma métrica: `curl -s localhost:3001/metrics | grep event_broker_connected`.

### Quando uma dependência falha

O produto continua a funcionar sem o modelo, sem o email e sem o broker (NFR-03, [13-app-sem-ia.md](13-app-sem-ia.md)). O que se faz em cada caso:

| Falha | Como se nota | O que o produto faz sozinho | O que o operador faz |
|---|---|---|---|
| **Modelo (Ollama)** | `curl -s localhost:3002/health` dá `"llm":"down"`. Métrica `llm_available` a 0 e `llm_requests_total` com `outcome="error"` ou `"timeout"`. No log do worker: `Extração sem modelo` ou `Pergunta dos detalhes sem modelo` | O assistente faz perguntas fixas e o registo chega ao fim. A correspondência pontua com regras e marca a sugestão como «sem IA». O worker continua `healthy` | `dc ps -a ollama` e `dc logs ollama`. Se estiver parado: `dc up -d ollama`. Se o modelo faltar (o `/health` continua `down` com o Ollama a correr): `dc run --rm ollama-pull`. Depois, aquecer o modelo (comando em [13-app-sem-ia.md](13-app-sem-ia.md#antes-de-começar)) |
| **Email (Mailpit, SMTP)** | `dc ps -a mailpit` mostra `unhealthy` ou `Exited`. No log da api: `api.notifications: falhou SuggestionValidated …, vai para api.notifications.retry.N: MailError`. Métrica `events_consumed_total{queue="api.notifications",outcome="retry"}` a subir | O aviso fica na aplicação. O email volta a ser tentado depois de 5 s, 30 s e 2 min. Depois disso, o evento vai para a `api.notifications.dlq` | `dc logs mailpit` e `dc up -d mailpit`. Se `event_dead_letter_messages{queue="api.notifications"}` for maior que 0, esses emails já não saem sozinhos: ver o ponto em aberto 2 do [13-app-sem-ia.md](13-app-sem-ia.md#pontos-em-aberto) |
| **Broker (RabbitMQ)** | `event_broker_connected` a 0 na api e no worker, e `outbox_pending_events` a subir na api. No log: `Sem ligação ao broker` e `Outbox: eventos em espera`. O `/health` da api continua `ok`, porque só depende da base de dados | A api continua a aceitar registos: os eventos ficam no outbox. A api e o worker tentam ligar-se outra vez (no máximo a cada 10 s). Quando o broker volta, o outbox publica o que ficou à espera (no log: `Outbox: a publicar outra vez`) | `dc ps -a rabbitmq` e `dc logs rabbitmq`. Se estiver parado: `dc up -d rabbitmq`. Confirmar que `event_broker_connected` volta a 1 e que `outbox_pending_events` desce para 0 |

Para a base de dados, ver [12-backup-e-reposicao-da-bd.md](12-backup-e-reposicao-da-bd.md). Sem ela, o `/health` da api dá 503.

## Pontos em aberto

1. O [diagrama de deployment](../diagrams/05-deployment.puml) ainda não mostra o proxy.
2. A VM não tem alertas: se cair, só se nota ao abrir o site. O [dashboard](10-logs-health-checks-e-metricas.md#dashboard) corre na mesma VM e também não avisa ninguém.
3. Ainda ninguém fez um deploy só com este guia, sem ajuda de quem o escreveu.
