/*
  Warnings:

  - The `reviews` column on the `GMapLead` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `latitude` column on the `GMapLead` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `longitude` column on the `GMapLead` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "GMapLead" DROP COLUMN "reviews",
ADD COLUMN     "reviews" INTEGER,
DROP COLUMN "latitude",
ADD COLUMN     "latitude" DOUBLE PRECISION,
DROP COLUMN "longitude",
ADD COLUMN     "longitude" DOUBLE PRECISION;
