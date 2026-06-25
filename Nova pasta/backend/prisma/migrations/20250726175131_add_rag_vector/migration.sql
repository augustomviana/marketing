-- CreateTable
CREATE TABLE "RagVector" (
    "id" TEXT NOT NULL,
    "knowledgeId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "embedding" DOUBLE PRECISION[],
    "status" TEXT NOT NULL DEFAULT 'READY',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RagVector_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RagVector_workspaceId_idx" ON "RagVector"("workspaceId");

-- CreateIndex
CREATE INDEX "RagVector_status_idx" ON "RagVector"("status");

-- AddForeignKey
ALTER TABLE "RagVector" ADD CONSTRAINT "RagVector_knowledgeId_fkey" FOREIGN KEY ("knowledgeId") REFERENCES "RagKnowledge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
