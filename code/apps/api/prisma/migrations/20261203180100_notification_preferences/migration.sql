-- US-19: preferência de notificação. Por defeito, avisos por email e na aplicação.
-- AlterTable
ALTER TABLE "cases"."users" ADD COLUMN     "email_notifications" BOOLEAN NOT NULL DEFAULT true;
