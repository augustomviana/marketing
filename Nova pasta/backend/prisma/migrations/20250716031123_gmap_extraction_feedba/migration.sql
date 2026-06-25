-- AlterTable
ALTER TABLE "GMapExtraction" ADD COLUMN     "cancelled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "log" TEXT,
ADD COLUMN     "progress" INTEGER,
ADD COLUMN     "statusDetail" TEXT;
