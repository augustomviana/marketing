-- AlterTable
ALTER TABLE "WhatsappChat" ADD COLUMN     "contactName" TEXT,
ADD COLUMN     "lastMessage" TEXT,
ADD COLUMN     "lastTimestamp" TIMESTAMP(3),
ADD COLUMN     "unreadCount" INTEGER DEFAULT 0;
