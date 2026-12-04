-- US-01: utilizadores e papéis.
-- CreateEnum
CREATE TYPE "cases"."UserRole" AS ENUM ('MEMBER', 'GUARD', 'ADMIN');

-- CreateTable
CREATE TABLE "cases"."users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "cases"."UserRole" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "cases"."users"("email");


-- Utilizadores de teste do login simulado (ADR-007), um ou mais por papel. Os IDs são
-- fixos para os testes e o seed da jornada (EN-16) os poderem usar. Sem
-- MOCK_LOGIN_ENABLED (produção), ninguém entra com eles.
INSERT INTO "cases"."users" ("id", "email", "name", "role") VALUES
  ('00000000-0000-4000-8000-000000000001', 'membro@lostfound.local', 'Marta Silva', 'MEMBER'),
  ('00000000-0000-4000-8000-000000000002', 'membro2@lostfound.local', 'Tiago Costa', 'MEMBER'),
  ('00000000-0000-4000-8000-000000000011', 'vigilante@lostfound.local', 'Rosa Santos', 'GUARD'),
  ('00000000-0000-4000-8000-000000000021', 'admin@lostfound.local', 'Administrador', 'ADMIN')
ON CONFLICT ("id") DO NOTHING;
