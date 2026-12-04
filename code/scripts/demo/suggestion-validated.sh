#!/bin/sh
# Demonstração do modo degradado (EN-08, ver docs/sprint-b/modo-degradado.md).
#
#   scripts/demo/suggestion-validated.sh
#
# Faz o que a F4 faz quando o vigilante valida uma sugestão (US-14): põe um
# SuggestionValidated no outbox, e a api publica-o e avisa quem perdeu (US-17). Serve
# para mostrar o aviso sem precisar de uma correspondência a sério. Enquanto a perda
# não tiver dono, o aviso vai para o membro de teste (Marta).
#
# Corre-se na pasta code/, com o docker compose a correr. Os IDs são inventados: o
# aviso não aponta para uma perda nem para um objeto que existam.
set -eu

docker compose exec -T db sh -c 'psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tA' <<'SQL'
WITH event AS (
  SELECT
    gen_random_uuid() AS id,
    'CASO-' || array_to_string(ARRAY(
      SELECT substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1)
      FROM generate_series(1, 6)
    ), '') AS case_code
), point AS (
  SELECT name, opening_hours FROM cases.drop_off_points ORDER BY name LIMIT 1
)
INSERT INTO cases.outbox_events (id, type, payload)
SELECT
  event.id,
  'SuggestionValidated',
  jsonb_build_object(
    'type', 'SuggestionValidated',
    'eventId', event.id,
    'occurredAt', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'suggestionId', gen_random_uuid(),
    'lostReportId', gen_random_uuid(),
    'foundItemId', gen_random_uuid(),
    'caseCode', event.case_code,
    'dropOffPoint', jsonb_build_object(
      'name', coalesce(point.name, 'Portaria'),
      'openingHours', coalesce(point.opening_hours, 'Dias úteis, das 8h às 20h')
    )
  )
FROM event LEFT JOIN point ON true
RETURNING 'Sugestão validada (evento ' || id || ', caso ' || (payload->>'caseCode') || ')';
SQL
