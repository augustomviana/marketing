/**
 * iaProcessingQueue.js
 * ---------------------------------------------------------------
 * Fila BullMQ dedicada para processamento de IA
 * - Gerencia jobs de classificação, geração de resposta, análise de sentimento
 * - Compatível com BullMQ Dashboard / Bull Board
 * - Isolada de filas de broadcast ou scraping
 * ---------------------------------------------------------------
 */

import { Queue } from 'bullmq';
import { redisConfig } from '../config/redisConfig.js';

export const iaProcessingQueue = new Queue('iaProcessingQueue', {
  connection: redisConfig,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 10000, // 10 segundos
    },
    removeOnComplete: true,
    removeOnFail: false,
  },
});
