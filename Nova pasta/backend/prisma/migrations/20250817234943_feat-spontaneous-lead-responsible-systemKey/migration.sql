-- DropIndex
DROP INDEX "public"."Campaign_deletedAt_idx";

-- AlterTable
ALTER TABLE "public"."Campaign" ADD COLUMN     "systemKey" TEXT,
ALTER COLUMN "deletedAt" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "public"."Lead" ADD COLUMN     "contactId" TEXT,
ADD COLUMN     "isSpontaneous" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "responsibleId" TEXT;

-- AlterTable
ALTER TABLE "public"."RagKnowledge" ADD COLUMN     "campaignId" INTEGER,
ADD COLUMN     "lastError" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Campaign_workspaceId_systemKey_key" ON "public"."Campaign"("workspaceId", "systemKey");

-- CreateIndex
CREATE INDEX "Lead_isSpontaneous_idx" ON "public"."Lead"("isSpontaneous");

-- CreateIndex
CREATE INDEX "Lead_responsibleId_idx" ON "public"."Lead"("responsibleId");

-- CreateIndex
CREATE INDEX "Lead_contactId_idx" ON "public"."Lead"("contactId");

-- CreateIndex
CREATE INDEX "RagKnowledge_campaignId_idx" ON "public"."RagKnowledge"("campaignId");

-- AddForeignKey
ALTER TABLE "public"."Lead" ADD CONSTRAINT "Lead_responsibleId_fkey" FOREIGN KEY ("responsibleId") REFERENCES "public"."Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Lead" ADD CONSTRAINT "Lead_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "public"."Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."RagKnowledge" ADD CONSTRAINT "RagKnowledge_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "public"."Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

