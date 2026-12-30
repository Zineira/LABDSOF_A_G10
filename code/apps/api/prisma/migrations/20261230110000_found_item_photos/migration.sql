-- US-08.2: fotos dos objetos em custódia (F2). Só o vigilante e o administrador as veem.
-- CreateTable
CREATE TABLE "cases"."found_item_photos" (
    "id" UUID NOT NULL,
    "found_item_id" UUID NOT NULL,
    "content_type" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "size" INTEGER NOT NULL,
    "added_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "found_item_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "found_item_photos_found_item_id_created_at_idx" ON "cases"."found_item_photos"("found_item_id", "created_at");

-- AddForeignKey
ALTER TABLE "cases"."found_item_photos" ADD CONSTRAINT "found_item_photos_found_item_id_fkey" FOREIGN KEY ("found_item_id") REFERENCES "cases"."found_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

