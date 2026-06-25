/*
  Warnings:

  - You are about to drop the column `wppMessageId` on the `ConversationMessage` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "ConversationMessage" DROP COLUMN "wppMessageId";

-- AlterTable
ALTER TABLE "WhatsappMessage" ADD COLUMN     "whatsappChatId" TEXT;

-- CreateTable
CREATE TABLE "WhatsappChat" (
    "id" TEXT NOT NULL,
    "whatsappSessionId" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "name" TEXT,
    "type" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsappChat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WhatsappChat_whatsappSessionId_idx" ON "WhatsappChat"("whatsappSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsappChat_whatsappSessionId_chatId_key" ON "WhatsappChat"("whatsappSessionId", "chatId");

-- CreateIndex
CREATE INDEX "WhatsappMessage_whatsappChatId_idx" ON "WhatsappMessage"("whatsappChatId");

-- AddForeignKey
ALTER TABLE "WhatsappChat" ADD CONSTRAINT "WhatsappChat_whatsappSessionId_fkey" FOREIGN KEY ("whatsappSessionId") REFERENCES "WhatsappSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsappMessage" ADD CONSTRAINT "WhatsappMessage_whatsappChatId_fkey" FOREIGN KEY ("whatsappChatId") REFERENCES "WhatsappChat"("id") ON DELETE SET NULL ON UPDATE CASCADE;
