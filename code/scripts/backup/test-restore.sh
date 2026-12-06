#!/bin/sh
# Ensaio da reposição (EN-11, NFR-09). Corre no CI e à mão:
#
#   docker compose run --rm --entrypoint sh db-backup /scripts/test-restore.sh
#
# Faz um backup, repõe-o numa base de dados à parte e compara o número de linhas
# de cada tabela com o original. Não toca na base de dados em uso.
set -eu

check=${PGDATABASE}_restore_check
start=$(date +%s)

backup_dir=$(mktemp -d)
BACKUP_DIR=$backup_dir sh "$(dirname "$0")/backup.sh" --once
file=$(ls "$backup_dir"/*.dump)

dropdb --if-exists "$check"
createdb "$check"
trap 'dropdb --if-exists "$check"; rm -rf "$backup_dir"' EXIT
RESTORE_DATABASE=$check sh "$(dirname "$0")/restore.sh" "$file"

counts() {
  # As tabelas da api estão no schema cases e as do worker no matching (ADR-004); as do
  # Prisma ficam no public e no matching.
  for table in $(psql -d "$1" -Atc "SELECT schemaname || '.' || tablename FROM pg_tables WHERE schemaname IN ('public', 'cases', 'matching') ORDER BY 1"); do
    echo "$table $(psql -d "$1" -Atc "SELECT count(*) FROM $table")"
  done
}

original=$(counts "$PGDATABASE")
restored=$(counts "$check")
echo "$original" | sed 's/^/test-restore: /'
if [ -z "$original" ] || [ "$original" != "$restored" ]; then
  echo "test-restore: FALHOU, a reposição não tem as mesmas tabelas e linhas" >&2
  echo "$restored" >&2
  exit 1
fi
echo "test-restore: OK em $(($(date +%s) - start)) s"
