-- CreateEnum
CREATE TYPE "ExtractionStatus" AS ENUM ('PENDING', 'RUNNING', 'FINISHED', 'FAILED');

-- CreateEnum
CREATE TYPE "GMapLeadStatus" AS ENUM ('NEW', 'IMPORTED', 'IGNORED', 'ERROR');

-- CreateTable
CREATE TABLE "GMapExtraction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "searchTerm" TEXT NOT NULL,
    "status" "ExtractionStatus" NOT NULL DEFAULT 'PENDING',
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "erroMsg" TEXT,
    "totalLeads" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GMapExtraction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GMapLead" (
    "id" TEXT NOT NULL,
    "extractionId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "website" TEXT,
    "category" TEXT,
    "ratings" TEXT,
    "reviews" TEXT,
    "plusCode" TEXT,
    "closingHour" TEXT,
    "latitude" TEXT,
    "longitude" TEXT,
    "instagram" TEXT,
    "facebook" TEXT,
    "linkedin" TEXT,
    "twitter" TEXT,
    "imagesFolder" TEXT,
    "status" "GMapLeadStatus" NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GMapLead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GMapLead_extractionId_idx" ON "GMapLead"("extractionId");

-- CreateIndex
CREATE UNIQUE INDEX "GMapLead_name_phone_website_key" ON "GMapLead"("name", "phone", "website");

-- AddForeignKey
ALTER TABLE "GMapExtraction" ADD CONSTRAINT "GMapExtraction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GMapLead" ADD CONSTRAINT "GMapLead_extractionId_fkey" FOREIGN KEY ("extractionId") REFERENCES "GMapExtraction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
