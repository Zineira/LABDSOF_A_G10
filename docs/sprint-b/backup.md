# Backup e reposição da base de dados

**Estado:** Rascunho · **Responsável:** Francisco · **Última revisão:** 2026-12-03

Como se faz o backup do PostgreSQL e como se repõe (EN-11, #70). Cumpre o [NFR-09](../sprint-a/08-nfrs.md): perda máxima de 24 h de dados e reposição em ≤ 1 h.

## O que está feito

- **Backup diário:** o serviço `db-backup` do `docker compose` faz um `pg_dump` (formato custom) quando arranca e depois a cada 24 h. Cada backup é um ficheiro `lostfound-<data UTC>.dump`.
- **Rotação:** os backups com mais de `BACKUP_KEEP_DAYS` dias são apagados. Assim, um dado apagado na aplicação desaparece também das cópias ([doc 12](../sprint-a/12-security-and-privacy.md), T-13).
- **Acesso restrito:** os ficheiros são criados com permissões `600` (só o dono os lê), porque têm dados pessoais.
- **Estado visível:** o `db-backup` fica `unhealthy` se o último backup tiver mais de 25 h (`docker compose ps`).
- **Reposição testada:** em cada PR, o CI faz um backup, repõe-o numa base de dados à parte e compara o número de linhas de cada tabela (`scripts/backup/test-restore.sh`).

O RabbitMQ não tem backup: os eventos por publicar estão no outbox, que está na base de dados. As sugestões de correspondência podem ser recalculadas a partir dos registos ([doc 04](../sprint-a/04-domain-model.md)).

## Configuração

No `.env` (ver `code/.env.example`):

| Variável | Por omissão | O que faz |
|---|---|---|
| `BACKUP_DIR` | volume `db-backups` | Onde ficam os backups. No servidor, uma pasta só acessível à equipa de operação |
| `BACKUP_KEEP_DAYS` | `7` | Quantos dias se guarda cada backup |

## Fazer um backup agora

```sh
cd code
docker compose run --rm db-backup --once
```

## Repor um backup

Demora poucos minutos com os volumes atuais; o ensaio do CI mostra o tempo de cada reposição.

```sh
cd code
# 1. Ver os backups que existem
docker compose run --rm --entrypoint ls db-backup -lh /backups
# 2. Parar quem escreve na base de dados
docker compose stop api worker
# 3. Repor (apaga e recria as tabelas, numa só transação: se falhar, fica como estava)
docker compose run --rm --entrypoint sh db-backup /scripts/restore.sh /backups/lostfound-<data>.dump
# 4. Voltar a arrancar
docker compose start api worker
```

Depois da reposição, perdem-se os dados criados desde o backup (no máximo 24 h). Os eventos que estavam no outbox e ainda não tinham sido publicados voltam a ser publicados; os consumidores ignoram os repetidos (EN-04).

### Se entrou uma migração depois do backup

O `restore.sh` só apaga e recria os objetos que estão no backup. Se uma migração tiver entrado depois do backup, as tabelas novas ficam e a `_prisma_migrations` reposta deixa de bater com o schema. Nesse caso, repõe-se numa base de dados vazia e corre-se o `migrate` a seguir, que aplica as migrações que faltam:

```sh
cd code
docker compose stop api worker
# Recriar a base de dados vazia
docker compose run --rm --entrypoint sh db-backup -c 'dropdb --force "$PGDATABASE" && createdb "$PGDATABASE"'
docker compose run --rm --entrypoint sh db-backup /scripts/restore.sh /backups/lostfound-<data>.dump
# Aplicar as migrações posteriores ao backup
docker compose run --rm migrate
docker compose start api worker
```

## Ensaiar a reposição

Sem tocar na base de dados em uso:

```sh
cd code
docker compose run --rm --entrypoint sh db-backup /scripts/test-restore.sh
```

## O que falta decidir

- **Proposta:** guardar uma cópia fora do servidor, como pede o [doc 04](../sprint-a/04-domain-model.md). Hoje os backups ficam no mesmo servidor que a base de dados: protegem contra erros e dados corrompidos, mas não contra a perda do servidor. Depende do servidor do deploy (EN-03, #62); uma hipótese é apontar o `BACKUP_DIR` para um armazenamento externo montado no servidor (por exemplo, uma Storage Box da Hetzner).
- **Proposta:** 7 dias de retenção. É um equilíbrio entre poder recuperar de um erro notado tarde e não guardar dados apagados durante muito tempo; a equipa ainda não o decidiu.
- Os backups não são cifrados. Se a cópia sair do servidor, deve ser cifrada antes.
