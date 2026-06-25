/*
  Warnings:

  - You are about to drop the column `linkedCampaignId` on the `Integration` table. All the data in the column will be lost.
  - You are about to drop the column `parserType` on the `Integration` table. All the data in the column will be lost.
  - You are about to drop the `KnowledgeSource` table. If the table is not empty, all the data it contains will be lost.

*/
-- AlterTable
ALTER TABLE "Integration" DROP COLUMN "linkedCampaignId",
DROP COLUMN "parserType";

-- DropTable
DROP TABLE "KnowledgeSource";

-- CreateTable
CREATE TABLE "AiAuditLog" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT,
    "entityId" TEXT,
    "prompt" TEXT,
    "response" TEXT,
    "aiVersion" VARCHAR(64),
    "aiScore" DOUBLE PRECISION,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiAuditLog_workspaceId_idx" ON "AiAuditLog"("workspaceId");

-- CreateIndex
CREATE INDEX "AiAuditLog_userId_idx" ON "AiAuditLog"("userId");

-- CreateIndex
CREATE INDEX "AiAuditLog_entity_idx" ON "AiAuditLog"("entity");

-- CreateIndex
CREATE INDEX "AiAuditLog_createdAt_idx" ON "AiAuditLog"("createdAt");
