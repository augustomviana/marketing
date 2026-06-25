/*
  Warnings:

  - A unique constraint covering the columns `[userId,provider]` on the table `GoogleOAuthToken` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "public"."GoogleOAuthToken_userId_workspaceId_provider_key";

-- AlterTable
ALTER TABLE "public"."GoogleOAuthToken" ALTER COLUMN "refreshToken" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "GoogleOAuthToken_userId_provider_key" ON "public"."GoogleOAuthToken"("userId", "provider");
