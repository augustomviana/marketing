// backend/src/queues/initialQueue.js

/**
 * =============================================================================
 * Fila BullMQ para envio automatizado da mensagem inicial da campanha.
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Gerenciar jobs de disparo de mensagem inicial (LLM ou template) para leads.
 * - Garante idempotência e controle por campaignId + leadId.
 * - Permite escalar workers e monitorar progresso do disparo em massa.
 * =============================================================================
 */

import { Queue } from "bullmq";

// Parâmetros do Redis (ajuste se usar senha/cluster)
const connection = {
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: Number(process.env.REDIS_PORT || 6379),
  password: process.env.REDIS_PASSWORD || undefined,
};

// Instância global da fila para o worker de mensagem inicial
export const initialQueue = new Queue("send-initial-message", {
  connection,
  defaultJobOptions: {
    removeOnComplete: true,
    removeOnFail: false,
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 5000,
    },
  },
});
