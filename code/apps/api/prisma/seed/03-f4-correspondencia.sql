-- F4 · Correspondência (US-12, US-14). Uma sugestão por decidir (garrafa) e uma validada
-- pela Rosa, com código do caso (chaves).
INSERT INTO "cases"."match_suggestions"
  ("id", "lost_report_id", "found_item_id", "score_value", "score_origin", "score_version",
   "explanation", "status", "case_code", "decided_by_id", "decided_at")
VALUES
  ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000101',
   '00000000-0000-4000-8000-000000000201', 0.86, 'RULES', 'rules-v1',
   'Mesma categoria, cor e local (B201), no mesmo dia', 'PROPOSED', NULL, NULL, NULL),
  ('00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000102',
   '00000000-0000-4000-8000-000000000202', 0.78, 'RULES', 'rules-v1',
   'Chaves com porta-chaves vermelho, no Bloco B, no dia seguinte', 'VALIDATED', 'CASO-DEMQ7K',
   '00000000-0000-4000-8000-000000000011', now())
ON CONFLICT ("id") DO NOTHING;

-- O que a validação publica (outbox, como no SuggestionsService.validate): a api marca a
-- perda como possível correspondência (F1) e avisa a Marta (F5), com o texto do aviso
-- real. O ID do evento é fixo, por isso correr o seed outra vez não volta a avisar.
INSERT INTO "cases"."outbox_events" ("id", "type", "payload")
SELECT
  '00000000-0000-4000-8000-000000000401',
  'SuggestionValidated',
  jsonb_build_object(
    'type', 'SuggestionValidated',
    'eventId', '00000000-0000-4000-8000-000000000401',
    'occurredAt', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'suggestionId', '00000000-0000-4000-8000-000000000302',
    'lostReportId', '00000000-0000-4000-8000-000000000102',
    'foundItemId', '00000000-0000-4000-8000-000000000202',
    'caseCode', 'CASO-DEMQ7K',
    'dropOffPoint', jsonb_build_object('name', p."name", 'openingHours', p."opening_hours")
  )
FROM "cases"."drop_off_points" p
WHERE p."id" = 'bloco-b'
ON CONFLICT ("id") DO NOTHING;
