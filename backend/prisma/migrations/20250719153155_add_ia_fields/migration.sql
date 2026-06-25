-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN     "aiDecision" TEXT,
ADD COLUMN     "aiScore" DOUBLE PRECISION,
ADD COLUMN     "aiVersion" VARCHAR(64);
