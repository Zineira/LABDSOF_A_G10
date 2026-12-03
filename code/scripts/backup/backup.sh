#!/bin/sh
# Backup da base de dados (EN-11, NFR-09). Corre no serviço db-backup do docker compose.
#
#   backup.sh         faz um backup já e depois um a cada BACKUP_INTERVAL_SECONDS (24 h)
#   backup.sh --once  faz um backup e termina
#
# Cada backup é um pg_dump em formato custom, em $BACKUP_DIR. Os backups com mais de
# BACKUP_KEEP_DAYS dias são apagados, para a eliminação de dados pessoais chegar às
# cópias (doc 12, T-13). Ligação: PGHOST, PGUSER, PGPASSWORD e PGDATABASE.
set -u
umask 077 # Os backups têm dados pessoais: só o dono os lê.

dir=${BACKUP_DIR:-/backups}
keep_days=${BACKUP_KEEP_DAYS:-7}
interval=${BACKUP_INTERVAL_SECONDS:-86400}

backup() {
  file="$dir/$PGDATABASE-$(date -u +%Y%m%dT%H%M%SZ).dump"
  # Escreve num ficheiro temporário: um backup a meio nunca parece completo.
  if pg_dump --format=custom --file="$file.partial"; then
    mv "$file.partial" "$file"
    echo "backup: $file ($(du -h "$file" | cut -f1))"
  else
    rm -f "$file.partial"
    echo "backup: FALHOU" >&2
    return 1
  fi
  find "$dir" -name '*.dump' -mmin +$((keep_days * 1440)) -print -delete |
    sed 's/^/backup: apagado por rotação /'
}

if [ "${1:-}" = "--once" ]; then
  backup
  exit
fi

while true; do
  # Uma falha não para o serviço: tenta outra vez no próximo ciclo, e o
  # healthcheck fica unhealthy enquanto não houver um backup recente.
  backup || true
  sleep "$interval"
done
