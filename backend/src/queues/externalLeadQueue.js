/**
 * =============================================================================
 * backend/src/queues/externalLeadQueue.js
 * -----------------------------------------------------------------------------
 * Fila BullMQ dedicada para leads vindos de integrações externas.
 * - Permite isolar carga, monitorar, escalar e reprocessar leads se necessário.
 * =============================================================================
 */
import { Queue } from 'bullmq';

export const externalLeadQueue = new Queue('externalLeadQueue', {
  connection: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: Number(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
  },
  defaultJobOptions: {
    removeOnComplete: true,
    removeOnFail: false,
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
  },
});
