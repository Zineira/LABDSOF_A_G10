-- US-12.2 e US-14: sugestões de correspondência (F4).
-- CreateEnum
CREATE TYPE "cases"."SuggestionStatus" AS ENUM ('PROPOSED', 'VALIDATED', 'REJECTED', 'OBSOLETE');

-- CreateTable
CREATE TABLE "cases"."match_suggestions" (
    "id" UUID NOT NULL,
    "lost_report_id" UUID NOT NULL,
    "found_item_id" UUID NOT NULL,
    "score_value" DOUBLE PRECISION NOT NULL,
    "score_origin" TEXT NOT NULL,
    "score_version" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "status" "cases"."SuggestionStatus" NOT NULL DEFAULT 'PROPOSED',
    "case_code" TEXT,
    "rejection_reason" TEXT,
    "decided_by_id" UUID,
    "decided_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_suggestions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "match_suggestions_case_code_key" ON "cases"."match_suggestions"("case_code");

-- CreateIndex
CREATE INDEX "match_suggestions_status_created_at_idx" ON "cases"."match_suggestions"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "match_suggestions_lost_report_id_found_item_id_key" ON "cases"."match_suggestions"("lost_report_id", "found_item_id");

-- Só uma sugestão validada por objeto: só se avisa uma pessoa (US-14). O findFirst do
-- serviço não chega quando dois vigilantes validam ao mesmo tempo; este índice fecha isso.
-- O Prisma não descreve índices parciais no schema, por isso só existe aqui.
CREATE UNIQUE INDEX "match_suggestions_one_validated_per_item" ON "cases"."match_suggestions"("found_item_id") WHERE "status" = 'VALIDATED';
