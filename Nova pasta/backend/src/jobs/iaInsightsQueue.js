/**
 * backend/src/jobs/iaInsightsQueue.js
 * ---------------------------------------------------------------
 * Fila BullMQ dedicada para geração de insights IA
 * - Exclusiva para processamento analítico e preditivo
 * - Permite desacoplamento do fluxo de mensagens
 * ---------------------------------------------------------------
 */

import { Queue } from 'bullmq';
import { redisConfig } from '../config/redisConfig.js';

export const iaInsightsQueue = new Queue('iaInsightsQueue', {
  connection: redisConfig,
  defaultJobOptions: {
    attempts: 2,
    backoff: {
      type: 'fixed',
      delay: 15000,
    },
    removeOnComplete: true,
    removeOnFail: false,
  },
});
