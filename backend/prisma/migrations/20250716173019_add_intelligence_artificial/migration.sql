-- AlterTable
ALTER TABLE "WhatsappMessage" ADD COLUMN     "aiResponse" TEXT,
ADD COLUMN     "aiScore" DOUBLE PRECISION,
ADD COLUMN     "intent" TEXT,
ADD COLUMN     "processedBy" TEXT,
ADD COLUMN     "sentiment" TEXT;
