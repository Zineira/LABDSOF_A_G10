# Deploy no servidor de demonstração

**Estado:** Rascunho · **Responsável:** Leonardo · **Última revisão:** 2026-12-06

Como a aplicação chega a um servidor acessível por HTTPS, como se configura e como se volta atrás (EN-03.1, #127, e EN-03.2, #128). Segue o [ADR-008](../adr/ADR-008-deployment-e-ci-cd.md): Docker Compose num único servidor, imagens marcadas com o commit e rollback para a imagem anterior.

**Endereço:** https://158-158-40-41.sslip.io

## O que está feito

- **Servidor:** uma VM na Azure com o mesmo `docker compose` do desenvolvimento, mais o `docker-compose.prod.yml`.
- **HTTPS (EN-03.2):** um proxy Caddy à frente da web. Pede o certificado à Let's Encrypt, renova-o e redireciona o HTTP para HTTPS. Com HTTPS, o cookie da sessão sai com `Secure` ([ADR-007](../adr/ADR-007-autenticacao.md)).
- **Só o proxy fica exposto**, nas portas 80 e 443. A web, a api, o worker, a base de dados, o broker, o Mailpit e o Ollama só escutam na própria máquina. A firewall da Azure só deixa entrar as portas 22, 80 e 443.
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
  3. smoke test: https://…/health e a página de login
```

Também se pode correr à mão: no GitHub, **Actions → Deploy → Run workflow**, escolhendo o branch.

No servidor:

```text
/srv/lostfound/
  shared/.env         configuração e segredos (só existe aqui)
  releases/<commit>/  o código de cada versão guardada
  current →           a versão que está a correr
  releases.log        quando cada versão entrou
  backups/            backups da base de dados (EN-11, ver backup.md)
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

O `.env` do servidor está em `/srv/lostfound/shared/.env`, com permissões `600`. Não está no git, nem nos secrets do GitHub: o workflow não precisa de o ler.

Quando um PR junta uma variável obrigatória ao `docker-compose.yml`, o autor pede ao Leonardo, que hoje é o único com acesso de administração ao servidor (utilizador `azureuser`), para a pôr neste `.env` antes do merge. O valor é gerado no servidor. Senão, o deploy dessa versão falha e o servidor fica na anterior. Aconteceu a 6/12 com o `MATCHING_DB_PASSWORD` (EN-14, #221).

### Segredos

| Segredo | Onde | Para quê |
|---|---|---|
| Passwords da base de dados (também a do utilizador do worker) e do RabbitMQ, `AUTH_SECRET` | `.env` do servidor | Gerados no servidor; nunca saíram dele |
| `DEPLOY_SSH_KEY` | Secret do repositório no GitHub | A chave privada com que o workflow entra no servidor, como o utilizador `deploy`. A chave pública está no `authorized_keys` desse utilizador |
| Chave de administração da VM | Com quem a criou | Para a operação à mão (utilizador `azureuser`) |

O utilizador `deploy` não tem `sudo`, mas está no grupo `docker`, o que na prática dá acesso de administrador à máquina. Por isso a chave do workflow só existe nos secrets do GitHub.

### Login simulado

Ainda não há login institucional. Para a demonstração, o servidor tem `MOCK_LOGIN_ENABLED=true`: qualquer pessoa com o endereço entra com qualquer papel. O [doc 12](../sprint-a/12-security-and-privacy.md) (T-11) aceita a flag num ambiente de demonstração, e este servidor é só isso. Até haver SSO:

- não se põem dados pessoais reais no servidor;
- a api regista um aviso no arranque, porque a flag está ligada;
- os emails ficam no Mailpit do servidor e não saem para fora.

## Rollback

O deploy já volta atrás sozinho se a versão nova não arrancar. Para voltar atrás à mão, por exemplo quando a versão arranca mas tem um erro:

```sh
ssh azureuser@158.158.40.41
sudo -u deploy sh /srv/lostfound/current/code/scripts/deploy/rollback.sh             # lista as versões
sudo -u deploy sh /srv/lostfound/current/code/scripts/deploy/rollback.sh <commit>    # volta a essa versão
```

O rollback usa as imagens já construídas, por isso demora segundos. Não desfaz migrações: dentro de um sprint, as migrações só acrescentam ([ADR-008](../adr/ADR-008-deployment-e-ci-cd.md)), e a versão anterior funciona com a base de dados atual. Se a versão já não estiver guardada, faz-se o deploy desse commit pelo workflow.

Depois do rollback, o próximo merge na `main` faz o deploy normal.

### Não voltar a antes da 42268a6

O merge 42268a6 (#205) passou o RabbitMQ da 4.3.8 para a 4.4.0. A 4.4 muda o formato das filas clássicas no volume `rabbitmq-data` e, segundo a review da #205, a 4.3 não arranca com esse volume. Por isso, o rollback não pode voltar a uma versão anterior à 42268a6: o broker deixa de arrancar.

Se for mesmo preciso voltar a essa versão (no servidor, como `deploy`, em `/srv/lostfound/current/code`):

| Passo | O que se faz |
|---|---|
| 1. Backup | `docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm db-backup --once` ([backup antes de mudar de versão](#backup-antes-de-mudar-de-versão)) |
| 2. Parar e remover o broker | `docker compose -f docker-compose.yml -f docker-compose.prod.yml rm -sf rabbitmq` |
| 3. Apagar o volume | `docker volume rm lost-and-found_rabbitmq-data` |
| 4. Rollback | `sh scripts/deploy/rollback.sh <commit>`; a 4.3 cria um volume novo. Só funciona se a versão estiver entre as 5 guardadas; senão, faz-se o deploy desse commit pelo workflow |

Os eventos por publicar não se perdem: estão no outbox, que está na base de dados ([eventos.md](eventos.md)), e a api publica-os quando o broker voltar. Perdem-se as mensagens que já tinham saído do outbox e ainda estavam nas filas, por consumir.

### Backup antes de mudar de versão

Um deploy que muda a versão do RabbitMQ ou do PostgreSQL só se faz depois de um backup da base de dados. No servidor, como `deploy`, em `/srv/lostfound/current/code`:

```sh
docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm db-backup --once
```

Como se repõe está no [backup.md](backup.md). Uma mudança destas pode não ter volta pelo `rollback.sh`, como a 4.4 do RabbitMQ.

## Operação

| Para… | Comando no servidor (como `deploy`, em `/srv/lostfound/current/code`) |
|---|---|
| Ver o estado | `docker compose -f docker-compose.yml -f docker-compose.prod.yml ps` |
| Ver os logs da api | `docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f api` |
| Ver os emails enviados | `ssh -L 8025:localhost:8025 azureuser@158.158.40.41` e abrir http://localhost:8025 |
| Ver as versões | `cat /srv/lostfound/releases.log` |

## Pontos em aberto

1. O [diagrama de deployment](../diagrams/05-deployment.puml) ainda não mostra o proxy.
2. A VM não tem alertas: se cair, só se nota ao abrir o site (o [EN-05](observabilidade.md) trata dos logs e das métricas).
