-- US-08.1: objetos em custódia, locais de entrega e categorias.
-- CreateEnum
CREATE TYPE "cases"."FoundItemStatus" AS ENUM ('PENDING_CONFIRMATION', 'IN_CUSTODY', 'IN_CONFIRMATION', 'HANDED_OVER', 'DONATED', 'DISCARDED');

-- CreateTable
CREATE TABLE "cases"."drop_off_points" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "opening_hours" TEXT NOT NULL,

    CONSTRAINT "drop_off_points_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cases"."categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cases"."found_items" (
    "id" UUID NOT NULL,
    "custody_code" TEXT NOT NULL,
    "status" "cases"."FoundItemStatus" NOT NULL DEFAULT 'IN_CUSTODY',
    "category_id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "private_marks" TEXT,
    "private_contents" TEXT,
    "private_serial_number" TEXT,
    "location" TEXT,
    "found_at" TIMESTAMP(3) NOT NULL,
    "custody_point_id" TEXT NOT NULL,
    "registered_by_id" UUID NOT NULL,
    "handed_in_by_id" UUID,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "found_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "found_items_custody_code_key" ON "cases"."found_items"("custody_code");

-- CreateIndex
CREATE INDEX "found_items_status_created_at_idx" ON "cases"."found_items"("status", "created_at");

-- AddForeignKey
ALTER TABLE "cases"."found_items" ADD CONSTRAINT "found_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "cases"."categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases"."found_items" ADD CONSTRAINT "found_items_custody_point_id_fkey" FOREIGN KEY ("custody_point_id") REFERENCES "cases"."drop_off_points"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
