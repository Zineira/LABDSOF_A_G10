-- US-06: o código do caso e o balcão, depois de o vigilante validar uma sugestão.
-- AlterTable
ALTER TABLE "cases"."lost_item_reports" ADD COLUMN     "case_code" TEXT,
ADD COLUMN     "drop_off_point_name" TEXT,
ADD COLUMN     "drop_off_point_hours" TEXT;
