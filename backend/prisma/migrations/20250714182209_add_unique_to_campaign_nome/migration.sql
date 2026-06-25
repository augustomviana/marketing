/*
  Warnings:

  - A unique constraint covering the columns `[nome]` on the table `Campaign` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "Campaign_nome_key" ON "Campaign"("nome");
