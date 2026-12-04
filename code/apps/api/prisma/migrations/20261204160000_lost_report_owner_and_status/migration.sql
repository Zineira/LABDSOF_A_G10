-- US-31: dono, estado, locais do catálogo e intervalo da perda.
-- CreateEnum
CREATE TYPE "cases"."LostReportStatus" AS ENUM ('OPEN', 'POSSIBLE_MATCH', 'RESOLVED', 'CANCELLED', 'EXPIRED');

-- AlterTable
ALTER TABLE "cases"."lost_item_reports" ADD COLUMN     "approximate_location" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "locations" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "lost_from" TIMESTAMP(3),
ADD COLUMN     "lost_to" TIMESTAMP(3),
ADD COLUMN     "owner_id" UUID,
ADD COLUMN     "status" "cases"."LostReportStatus" NOT NULL DEFAULT 'OPEN',
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "lost_item_reports_owner_id_created_at_idx" ON "cases"."lost_item_reports"("owner_id", "created_at");
