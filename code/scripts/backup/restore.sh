#!/bin/sh
# Repõe um backup (EN-11). Corre no serviço db-backup do docker compose:
#
#   docker compose stop api worker
#   docker compose run --rm --entrypoint sh db-backup /scripts/restore.sh /backups/<ficheiro>.dump
#   docker compose start api worker
#
# Apaga e recria as tabelas da base de dados de destino (por omissão PGDATABASE;
# muda-se com RESTORE_DATABASE). Tudo numa transação: se falhar, fica como estava.
set -eu

file=${1:?Uso: restore.sh <ficheiro.dump>}
target=${RESTORE_DATABASE:-$PGDATABASE}

pg_restore --clean --if-exists --no-owner --exit-on-error --single-transaction \
  --dbname="$target" "$file"
echo "restore: $file reposto em $target"
