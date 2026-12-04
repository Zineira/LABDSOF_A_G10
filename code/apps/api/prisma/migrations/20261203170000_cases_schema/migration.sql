-- EN-13: as tabelas da api passam para o schema `cases` (ADR-004).
-- Move as tabelas em vez de as recriar, para não perder dados.
CREATE SCHEMA IF NOT EXISTS "cases";

ALTER TABLE "public"."lost_item_reports" SET SCHEMA "cases";
ALTER TABLE "public"."found_item_reports" SET SCHEMA "cases";
ALTER TABLE "public"."outbox_events" SET SCHEMA "cases";
ALTER TABLE "public"."processed_events" SET SCHEMA "cases";
ALTER TABLE "public"."notifications" SET SCHEMA "cases";
