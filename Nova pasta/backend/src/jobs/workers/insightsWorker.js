/**
 * =============================================================================
 * backend/src/jobs/workers/insightsWorker.js
 * -----------------------------------------------------------------------------
 * Worker BullMQ para geração de insights preditivos
 * - Agrega dados de WhatsappMessages
 * - Calcula tendências de intenção, sentimento
 * - Permite alertas de anomalias (extensível)
 * - Usa o factory central de BullMQ (config/bullmq.js)
 * =============================================================================
 */

import { createWorker } from '../../config/bullmq.js';
import { prisma } from '../../../prisma.js';

// Nome padronizado da fila
const QUEUE_NAME = 'insightsQueue';

console.log(`[InsightsWorker] Inicializando worker BullMQ na fila: ${QUEUE_NAME}`);

export const insightsWorker = createWorker(
  QUEUE_NAME,
  async (job) => {
    console.log('[InsightsWorker] Iniciando geração de insights.');

    // Exemplo: contar mensagens por intenção
    const intentAggregation = await prisma.whatsappMessage.groupBy({
      by: ['intent'],
      _count: { intent: true },
    });

    // Exemplo: contar por sentimento
    const sentimentAggregation = await prisma.whatsappMessage.groupBy({
      by: ['sentiment'],
      _count: { sentiment: true },
    });

    // Grava em SystemConfig (ou poderia ser tabela de insights dedicada)
    await prisma.systemConfig.upsert({
      where: { key: 'IA_INTENT_DASHBOARD' },
      update: { value: JSON.stringify(intentAggregation) },
      create: { key: 'IA_INTENT_DASHBOARD', value: JSON.stringify(intentAggregation) },
    });

    await prisma.systemConfig.upsert({
      where: { key: 'IA_SENTIMENT_DASHBOARD' },
      update: { value: JSON.stringify(sentimentAggregation) },
      create: { key: 'IA_SENTIMENT_DASHBOARD', value: JSON.stringify(sentimentAggregation) },
    });

    console.log('[InsightsWorker] ✅ Insights gerados e salvos.');
  }
);
