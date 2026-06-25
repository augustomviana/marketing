-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN     "feedback" VARCHAR(16),
ADD COLUMN     "feedbackAt" TIMESTAMP(3),
ADD COLUMN     "feedbackBy" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "workspaceId" TEXT;
