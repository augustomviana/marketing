//backend/src/services/broadcastQueue.js

/**
 * Serviço profissional de broadcast assíncrono via BullMQ (Queue).
 * 
 * - Este módulo implementa uma FILA de processamento de eventos "leads-update" usando BullMQ.
 * - Objetivo: garantir entrega escalável, segura e com tolerância a falhas de eventos para o frontend/real-time.
 * - Indicado para cenários de alto volume (ex: envio em massa, atualização global, etc).
 * - Permite retries automáticos, logs de erro, monitoramento de jobs, rate-limit, etc.
 * - NÃO substitui o serviço broadcastService.js (que emite Socket.IO instantâneo para pequenos volumes).
 * - Recomenda-se usar para disparo em massa, jobs de notificação assíncronos, ou integração com sistemas externos.
 * * - Fila BullMQ para gerenciamento de eventos de campanhas (envio em massa, leads-update, reenvio, etc).
 * - Pronto para alto volume, tolerância a falhas, retries automáticos, TTL e deduplicação.
 * - NÃO dispara mensagens instantâneas direto para Socket.IO (use broadcastService.js para pequenos eventos).
 * Para uso:
 *   - Use `enqueueLeadUpdate(payload)` para adicionar evento na fila.
 *   - O worker (broadcastWorker.js) processa cada evento e emite para o frontend via Socket.IO.
 * 
 * Requisitos:
 *   - Redis ativo e acessível.
 *   - BullMQ instalado (npm install bullmq).
 */


import { Queue } from 'bullmq';
import { getIO } from '../socket.js'; // Worker usa getIO para emitir eventos após processar job
import IORedis from 'ioredis';

// ==============================
// CONFIGURAÇÃO DO REDIS
// ==============================
const redisOptions = {
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
  // username/password/cluster se necessário para produção
};

// ==============================
// CRIAÇÃO DA FILA BULLMQ
// ==============================
export const broadcastQueue = new Queue('broadcast', {
  connection: new IORedis(redisOptions),
  defaultJobOptions: {
    removeOnComplete: 500,
    removeOnFail: 500,
    attempts: 5,                      // Até 5 tentativas em caso de erro
    backoff: { type: 'exponential', delay: 4000 }, // Retentativa com espera crescente
    timeout: 30000,                   // Tempo máximo por job (ms)
    // Limita jobs antigos na fila para evitar vazamento de memória
  }
});

/**
 * Enfileira um evento de atualização de lead para processamento assíncrono (leads-update).
 * Útil para grandes volumes (ex: importações, syncs, etc).
 * @param {Object} payload - Dados do evento { type, campaignId, lead, status, userId }
 */
export async function enqueueLeadUpdate(payload) {
  await broadcastQueue.add('leads-update', payload, {
    removeOnComplete: true,
    attempts: 5,
    backoff: { type: 'exponential', delay: 3000 }
  });
}

/**
 * Enfileira um envio em massa (send-mass) **de forma idempotente** (evita duplicatas se passar jobId).
 * @param {Object} payload - Ex: { campaignId, lead, mensagem, userId, originalMessageId, ... }
 * @param {String} jobId   - Opcional: id único para deduplicação (ex: originalMessageId)
 * @param {Number} ttlMs   - Opcional: tempo de vida do job na fila (ex: 10 min)
 */
export async function enqueueMassSend(payload, jobId = null, ttlMs = 600000) {
  // Idempotência: se passar jobId (ex: originalMessageId), evita duplicidade no BullMQ
  const opts = {
    removeOnComplete: 500,
    removeOnFail: 500,
    attempts: 5,
    backoff: { type: 'exponential', delay: 4000 },
    timeout: 30000,
    // TTL para não travar a fila com jobs velhos
    ...(ttlMs ? { jobId, ttl: ttlMs } : { jobId })
  };
  await broadcastQueue.add('send-mass', payload, opts);
}

// OBS: Sempre usar enqueueMassSend em vez de broadcastQueue.add('send-mass',...) diretamente
//      para garantir padronização, controle de retries e idempotência.

/**
 * EXEMPLO DE USO PARA CONTROLLER:
 * await enqueueMassSend({ campaignId, lead, mensagem, userId, originalMessageId: id }, `sendmass:${id}`);
 */

