-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL,
    "wppMessageId" TEXT NOT NULL,
    "whatsappSessionId" TEXT NOT NULL,
    "from" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "type" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "isFromMe" BOOLEAN NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "ack" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Message_wppMessageId_key" ON "Message"("wppMessageId");

-- CreateIndex
CREATE INDEX "Message_whatsappSessionId_idx" ON "Message"("whatsappSessionId");

-- CreateIndex
CREATE INDEX "Message_from_idx" ON "Message"("from");

-- CreateIndex
CREATE INDEX "Message_userId_idx" ON "Message"("userId");

-- CreateIndex
CREATE INDEX "WhatsappSession_userId_idx" ON "WhatsappSession"("userId");

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_whatsappSessionId_fkey" FOREIGN KEY ("whatsappSessionId") REFERENCES "WhatsappSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
