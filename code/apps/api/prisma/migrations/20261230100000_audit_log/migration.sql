-- US-03: auditoria das ações sensíveis (F2). Só se acrescentam linhas.

-- CreateEnum
CREATE TYPE "cases"."AuditAction" AS ENUM ('PRIVATE_DETAILS_VIEWED', 'INVENTORY_VIEWED', 'LOST_REPORT_VIEWED', 'CLAIM_APPROVED', 'CLAIM_REJECTED', 'ITEM_HANDED_OVER', 'ABUSE_BLOCKED');

-- CreateTable
CREATE TABLE "cases"."audit_log" (
    "id" UUID NOT NULL,
    "action" "cases"."AuditAction" NOT NULL,
    "actor_id" UUID,
    "actor_role" "cases"."UserRole",
    "found_item_id" UUID,
    "target_id" UUID,
    "detail" TEXT,
    "correlation_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "audit_log_created_at_idx" ON "cases"."audit_log"("created_at");

-- CreateIndex
CREATE INDEX "audit_log_found_item_id_idx" ON "cases"."audit_log"("found_item_id");

-- CreateIndex
CREATE INDEX "audit_log_actor_id_idx" ON "cases"."audit_log"("actor_id");


-- O que o Prisma não gera (base-de-dados.md).
-- O histórico não se pode alterar (US-03): qualquer UPDATE, DELETE ou TRUNCATE falha,
-- venha da api, de um script ou de uma consulta à mão.
CREATE FUNCTION "cases"."audit_log_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'A auditoria só aceita linhas novas (US-03)';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "audit_log_no_update_or_delete"
  BEFORE UPDATE OR DELETE ON "cases"."audit_log"
  FOR EACH ROW EXECUTE FUNCTION "cases"."audit_log_append_only"();

CREATE TRIGGER "audit_log_no_truncate"
  BEFORE TRUNCATE ON "cases"."audit_log"
  FOR EACH STATEMENT EXECUTE FUNCTION "cases"."audit_log_append_only"();
