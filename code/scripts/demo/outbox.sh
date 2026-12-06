#!/bin/sh
# Demonstração do modo degradado (EN-19, ver docs/sprint-b/modo-degradado.md).
#
#   scripts/demo/outbox.sh
#
# Mostra o estado do outbox da api (ADR-005): as métricas `event_broker_connected` e
# `outbox_pending_events` (EN-06) e os últimos eventos gravados, com a hora a que
# saíram para o broker. Com o broker em baixo, os eventos novos ficam sem
# `published_at`; quando ele volta, a api publica-os e a coluna fica preenchida.
#
# Corre-se na pasta code/, com o docker compose a correr. Só lê: não muda nada.
set -eu

docker compose exec -T api wget -qO- localhost:3001/metrics \
  | grep -E '^(event_broker_connected|outbox_pending_events) '

docker compose exec -T db sh -c 'psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
SELECT type, created_at, coalesce(published_at::text, 'à espera') AS published_at
FROM cases.outbox_events
ORDER BY created_at DESC
LIMIT 5;
SQL
