/*
  Warnings:

  - The `ratings` column on the `GMapLead` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "GMapLead" DROP COLUMN "ratings",
ADD COLUMN     "ratings" DOUBLE PRECISION;
