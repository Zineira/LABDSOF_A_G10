-- US-21: a decisão do vigilante sobre a posse, no balcão (F3, balcao.md).
-- CreateEnum
CREATE TYPE "cases"."DeskConfirmationStatus" AS ENUM ('APPROVED', 'REJECTED', 'HANDED_OVER');

-- CreateEnum
CREATE TYPE "cases"."IdentityCheck" AS ENUM ('ISEP_CARD', 'ID_DOCUMENT', 'OTHER');

-- CreateTable
CREATE TABLE "cases"."desk_confirmations" (
    "id" UUID NOT NULL,
    "found_item_id" UUID NOT NULL,
    "lost_report_id" UUID,
    "suggestion_id" UUID,
    "case_code" TEXT,
    "without_notice" BOOLEAN NOT NULL,
    "guard_id" UUID NOT NULL,
    "status" "cases"."DeskConfirmationStatus" NOT NULL,
    "rejection_reason" TEXT,
    "identity_check" "cases"."IdentityCheck",
    "handed_over_by_id" UUID,
    "handed_over_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "desk_confirmations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "desk_confirmations_found_item_id_idx" ON "cases"."desk_confirmations"("found_item_id");

-- O que o Prisma não gera (base-de-dados.md).
-- Regra 13: um objeto só tem uma confirmação aprovada ou entregue. Um segundo pedido
-- ao mesmo tempo falha aqui, mesmo que passe o controlo de concorrência do objeto.
CREATE UNIQUE INDEX "desk_confirmations_one_approved_per_item" ON "cases"."desk_confirmations"("found_item_id") WHERE "status" IN ('APPROVED', 'HANDED_OVER');

-- Regra 12: rejeitar exige motivo. Aprovar exige a identidade confirmada (US-21).
ALTER TABLE "cases"."desk_confirmations" ADD CONSTRAINT "desk_confirmations_reason_when_rejected" CHECK ("status" <> 'REJECTED' OR "rejection_reason" IS NOT NULL);
ALTER TABLE "cases"."desk_confirmations" ADD CONSTRAINT "desk_confirmations_identity_when_approved" CHECK ("status" = 'REJECTED' OR "identity_check" IS NOT NULL);
