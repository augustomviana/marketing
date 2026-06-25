// backend/src/services/broadcastWorker.js

/**
 * Worker BullMQ para processamento assíncrono de eventos de broadcast e envios em massa de campanhas.
 *
 * - Escuta jobs da fila 'broadcast' (criada em broadcastQueue.js)
 * - Emite eventos 'leads-update' e 'send-mass-progress' via Socket.IO em tempo real
 * - Indicado para grandes volumes e processamento resiliente
 * - Permite retries, logs de erro, monitoramento via BullMQ UI, etc.
 * - NÃO armazena lógica de negócio pesada: foco em notificação, orquestração e disparo WhatsApp
 * - Processar jobs de envio em massa de mensagens.
 * - Emitir evento 'send-mass-progress' a cada mensagem processada.
 *
 * Requisitos:
 *   - Redis operacional
 *   - Socket.IO inicializado (getIO configurado)
 *   - Executar como processo separado do server.js (ex: pm2, node, docker)
 *
 * Execução:
 *   node src/services/broadcastWorker.js
 *   (ou registre via PM2/process manager)
 */

import { Worker } from 'bullmq';
import { getIO } from '../socket.js';
import { broadcastQueue } from './broadcastQueue.js';
import { prisma } from '../prisma.js';

// Tracker simples de progresso (só no processo atual)
const progressMap = new Map();

export const worker = new Worker(
  'broadcast',
  async (job) => {
    // === ENVIOS EM MASSA ===
    if (job.name === 'send-mass') {
      const { campaignId, lead, mensagem, originalMessageId, userId, isRetry } = job.data;
      const io = getIO();

      let status = 'enviado';
      let erro = null;

      // --- ENVIO REAL (AJUSTE PARA SUA INTEGRAÇÃO) ---
      try {
        // Exemplo: await sendWhatsappMessage(lead.whatsapp, mensagem);
        await prisma.message.create({
          data: {
            lead_id: lead.id,
            mensagem,
            status,
            enviado_em: new Date(),
            erro: null
          }
        });
      } catch (err) {
        status = 'erro';
        erro = err.message || String(err);
        await prisma.message.create({
          data: {
            lead_id: lead.id,
            mensagem,
            status,
            enviado_em: new Date(),
            erro
          }
        });
      }

      // === PROGRESSO REAL-TIME ===
      let progresso = progressMap.get(campaignId) || 0;
      progresso += 1;
      progressMap.set(campaignId, progresso);

      // Busca total apenas uma vez, se não veio do job
      let total = job.data.total || null;
      if (!total) {
        total = await prisma.lead.count({ where: { campanha_id: campaignId } });
      }

      // Feedback de progresso (Socket.IO)
      if (io) {
        io.emit('send-mass-progress', {
          campaignId,
          leadId: lead.id,
          status,
          erro,
          progresso,
          total,
          userId,
          isRetry: !!isRetry,
          timestamp: new Date()
        });
      }
    }

    // === OUTROS JOBS (leads-update etc) ===
    if (job.name === 'leads-update') {
      const io = getIO();
      if (io) {
        io.emit('leads-update', { ...job.data, timestamp: new Date() });
      }
    }
  },
  {
    connection: broadcastQueue.connection,
    concurrency: 5,
    removeOnComplete: 500, // Limpa jobs completos automaticamente
    removeOnFail: 500,     // Limpa jobs com falha automaticamente
    attempts: 5,           // Até 5 tentativas automáticas
    backoff: { type: 'exponential', delay: 5000 }, // Exponencial, começa em 5s
  }
);

// Logging profissional
worker.on('failed', (job, err) => {
  console.error(`[BullMQ] Job falhou (ID=${job.id}, name=${job.name}):`, err);
});

worker.on('completed', (job) => {
  // Log só se desejar rastreamento de lotes
});

worker.on('error', (err) => {
  console.error('[BullMQ] Erro crítico no Worker:', err);
});

// Encerramento seguro
process.on('SIGINT', async () => {
  console.log('[BullMQ] Finalizando worker...');
  await worker.close();
  process.exit(0);
});
