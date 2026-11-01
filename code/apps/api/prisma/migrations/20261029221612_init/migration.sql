-- CreateTable
CREATE TABLE "lost_item_reports" (
    "id" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lost_item_reports_pkey" PRIMARY KEY ("id")
);
