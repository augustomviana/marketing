-- CreateTable
CREATE TABLE "RagKnowledge" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL,
    "rawText" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RagKnowledge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RagKnowledge_workspaceId_idx" ON "RagKnowledge"("workspaceId");

-- CreateIndex
CREATE INDEX "RagKnowledge_status_idx" ON "RagKnowledge"("status");
