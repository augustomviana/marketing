/*
  Warnings:

  - You are about to drop the column `whatsappSessionId` on the `Conversation` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "Conversation_whatsappSessionId_idx";

-- AlterTable
ALTER TABLE "Conversation" DROP COLUMN "whatsappSessionId";

-- AlterTable
ALTER TABLE "ConversationMessage" ADD COLUMN     "errorMessage" TEXT,
ADD COLUMN     "status" TEXT;
