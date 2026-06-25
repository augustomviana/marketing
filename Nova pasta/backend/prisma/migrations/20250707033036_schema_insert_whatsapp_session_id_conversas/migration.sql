-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "whatsappSessionId" TEXT;

-- CreateIndex
CREATE INDEX "Conversation_whatsappSessionId_idx" ON "Conversation"("whatsappSessionId");
