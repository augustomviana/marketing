/*
  Warnings:

  - The `log` column on the `GMapExtraction` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "GMapExtraction" DROP COLUMN "log",
ADD COLUMN     "log" JSONB;
