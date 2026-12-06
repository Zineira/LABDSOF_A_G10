-- EN-14: a projeção da correspondência passa para a base de dados, no schema `matching`.
-- As permissões do utilizador do worker estão em prisma/grant-worker-role.mjs.

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "matching";

-- CreateTable
CREATE TABLE "matching"."projection_entries" (
    "side" TEXT NOT NULL,
    "id" UUID NOT NULL,
    "category" TEXT,
    "description" TEXT NOT NULL,
    "locations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "approximate_location" BOOLEAN NOT NULL DEFAULT false,
    "date_from" TIMESTAMP(3) NOT NULL,
    "date_to" TIMESTAMP(3) NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "projection_entries_pkey" PRIMARY KEY ("side","id")
);

-- CreateTable
CREATE TABLE "matching"."candidates" (
    "lost_report_id" UUID NOT NULL,
    "found_item_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "candidates_pkey" PRIMARY KEY ("lost_report_id","found_item_id")
);

-- CreateTable
CREATE TABLE "matching"."processed_events" (
    "event_id" UUID NOT NULL,
    "processed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "processed_events_pkey" PRIMARY KEY ("event_id")
);

