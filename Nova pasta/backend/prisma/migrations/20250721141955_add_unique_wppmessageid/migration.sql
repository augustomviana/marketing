/*
  Warnings:

  - A unique constraint covering the columns `[wppMessageId]` on the table `ConversationMessage` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "ConversationMessage_wppMessageId_key" ON "ConversationMessage"("wppMessageId");
