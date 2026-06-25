-- CreateTable
CREATE TABLE "public"."GoogleOAuthToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'google',
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT NOT NULL,
    "idToken" TEXT,
    "tokenType" TEXT,
    "scope" TEXT,
    "expiryDate" TIMESTAMP(3),
    "syncToken" TEXT,
    "lastSyncAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GoogleOAuthToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."LeadCalendarEvent" (
    "id" TEXT NOT NULL,
    "leadId" INTEGER NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "googleCalendarId" TEXT NOT NULL,
    "googleEventId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "startUtc" TIMESTAMP(3) NOT NULL,
    "endUtc" TIMESTAMP(3) NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
    "hasMeetLink" BOOLEAN NOT NULL DEFAULT true,
    "lastSyncAt" TIMESTAMP(3),
    "rawSnapshot" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeadCalendarEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GoogleOAuthToken_userId_idx" ON "public"."GoogleOAuthToken"("userId");

-- CreateIndex
CREATE INDEX "GoogleOAuthToken_workspaceId_idx" ON "public"."GoogleOAuthToken"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "GoogleOAuthToken_userId_workspaceId_provider_key" ON "public"."GoogleOAuthToken"("userId", "workspaceId", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "LeadCalendarEvent_googleEventId_key" ON "public"."LeadCalendarEvent"("googleEventId");

-- CreateIndex
CREATE INDEX "LeadCalendarEvent_leadId_workspaceId_idx" ON "public"."LeadCalendarEvent"("leadId", "workspaceId");

-- CreateIndex
CREATE INDEX "LeadCalendarEvent_userId_idx" ON "public"."LeadCalendarEvent"("userId");

-- CreateIndex
CREATE INDEX "LeadCalendarEvent_lastSyncAt_idx" ON "public"."LeadCalendarEvent"("lastSyncAt");

-- AddForeignKey
ALTER TABLE "public"."LeadCalendarEvent" ADD CONSTRAINT "LeadCalendarEvent_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "public"."Lead"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
