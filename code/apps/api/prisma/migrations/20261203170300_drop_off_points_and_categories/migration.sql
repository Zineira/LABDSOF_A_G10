-- EN-12: locais de entrega e categorias, em todos os ambientes.
-- O horário do Bloco B ainda não foi confirmado com o ISEP; a Portaria H tem vigilante 24 h
-- (caderno de encargos de 2020, ver docs/research). O administrador muda-os depois (US-32).
INSERT INTO "cases"."drop_off_points" ("id", "name", "opening_hours") VALUES
  ('bloco-b', 'Bloco B', 'Dias úteis, 9h00–18h00 (a confirmar)'),
  ('portaria-h', 'Portaria H', 'Todos os dias, 24 horas')
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "cases"."categories" ("id", "name") VALUES
  ('chaves', 'Chaves'),
  ('roupa', 'Roupa'),
  ('garrafas', 'Garrafas'),
  ('guarda-chuvas', 'Guarda-chuvas'),
  ('carregadores', 'Carregadores'),
  ('cartoes', 'Cartões'),
  ('perifericos', 'Periféricos'),
  ('outros', 'Outros')
ON CONFLICT ("id") DO NOTHING;
