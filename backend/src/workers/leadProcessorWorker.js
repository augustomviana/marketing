/**
 * =============================================================================
 * backend/src/workers/leadProcessorWorker.js
 * -----------------------------------------------------------------------------
 * Worker BullMQ dedicado a processar leads externos.
 * - Não interfere em filas internas do sistema.
 * - Pode rodar em processo separado para escalar horizontalmente.
 * =============================================================================
 */
import { Worker } from 'bullmq';
import { processLead } from '../services/leadProcessingService.js'; // Implemente conforme a lógica do seu negócio

const worker = new Worker('externalLeadQueue', async (job) => {
  const { lead, integrationId, campaignId, receivedAt, raw } = job.data;
  // Implemente aqui o processamento real do lead (salvar em banco, disparar eventos etc)
  await processLead(lead, { integrationId, campaignId, receivedAt, raw });
}, {
  connection: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: Number(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
  },
});

worker.on('completed', (job) => {
  console.info(`[leadProcessorWorker] Lead processado com sucesso: jobId=${job.id}`);
});
worker.on('failed', (job, err) => {
  console.error(`[leadProcessorWorker] Falha ao processar lead: jobId=${job.id}`, err);
});
