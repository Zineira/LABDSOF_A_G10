-- AlterTable
ALTER TABLE "lost_item_reports" ADD COLUMN     "details" TEXT,
ADD COLUMN     "location" TEXT,
ADD COLUMN     "time_description" TEXT;

-- CreateTable
CREATE TABLE "found_item_reports" (
    "id" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT,
    "time_description" TEXT,
    "details" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "found_item_reports_pkey" PRIMARY KEY ("id")
);
