-- F2 · Portaria (US-08). Dois objetos em custódia, registados pela Rosa, a vigilante de
-- teste. Os detalhes privados são os que o vigilante pergunta no balcão (US-20).
INSERT INTO "cases"."found_items"
  ("id", "custody_code", "status", "category_id", "description", "private_marks",
   "private_contents", "location", "found_at", "custody_point_id", "registered_by_id",
   "updated_at")
VALUES
  ('00000000-0000-4000-8000-000000000201', 'OBJ-DEMG7A', 'IN_CUSTODY', 'garrafas',
   'Garrafa de metal azul com autocolante', 'Amolgadela no fundo', NULL, 'B201',
   now() - interval '2 days', 'portaria-h', '00000000-0000-4000-8000-000000000011', now()),
  ('00000000-0000-4000-8000-000000000202', 'OBJ-DEMK3C', 'IN_CUSTODY', 'chaves',
   'Molho de chaves com porta-chaves vermelho', 'Letra M gravada no porta-chaves',
   'Três chaves e uma chave de cacifo', 'Bar do Bloco B',
   now() - interval '1 day', 'bloco-b', '00000000-0000-4000-8000-000000000011', now())
ON CONFLICT ("id") DO NOTHING;
