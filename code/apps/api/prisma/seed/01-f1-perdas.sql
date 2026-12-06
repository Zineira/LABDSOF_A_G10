-- F1 · Perdas (US-05, US-31). Duas perdas abertas da Marta, o membro de teste.
-- A segunda passa a «possível correspondência» quando a api tratar o SuggestionValidated
-- que a F4 põe no outbox (ver 03-f4-correspondencia.sql).
INSERT INTO "cases"."lost_item_reports"
  ("id", "owner_id", "status", "description", "locations", "approximate_location",
   "lost_from", "lost_to", "details")
VALUES
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000001', 'OPEN',
   'Garrafa de água azul, de metal, com um autocolante de uma banda', ARRAY['B201'], false,
   now() - interval '2 days 3 hours', now() - interval '2 days 1 hour', 'Tem uma amolgadela no fundo'),
  ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000001', 'OPEN',
   'Chaves de casa com um porta-chaves vermelho', ARRAY['B'], true,
   now() - interval '1 day 6 hours', now() - interval '1 day 2 hours', NULL)
ON CONFLICT ("id") DO NOTHING;
