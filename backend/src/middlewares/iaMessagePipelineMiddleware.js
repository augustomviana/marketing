/**
 * iaMessagePipelineMiddleware.js
 * ----------------------------------------------------------------
 * Middleware / Função Pipeline para processamento de mensagem
 * WhatsApp recebida via webhook ou proxy externo.
 * Etapas:
 * - Validar entrada
 * - Persistir no banco (com wppMessageId único)
 * - Enviar para fila IA (BullMQ) de forma assíncrona
 * - Logging estruturado e seguro
 * - Fallback para roteamento humano (placeholder)
 * ----------------------------------------------------------------
 */

import { prisma } from '../prisma.js';
import { iaProcessingQueue } from '../jobs/iaProcessingQueue.js';
import { v4 as uuidv4 } from 'uuid'; // <-- Importa gerador de UUID

/**
 * Pipeline de processamento de mensagens externas (webhook).
 * Gera wppMessageId único e envia para fila IA.
 */
export async function processIncomingMessagePipeline(req, res, next) {
  console.log('[IA_PIPELINE] >>> Recebeu chamada no pipeline IA', req.body);
  try {
    const { workspaceId, sessionId, from, to, body, isFromMe } = req.body;

    // 1️⃣ Validação de campos obrigatórios
    if (!workspaceId || !sessionId || !from || !to || !body) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // 2️⃣ Persistência inicial da mensagem externa
    // Gera wppMessageId ÚNICO via uuidv4 (garante deduplicação e padrão WhatsApp)
    const newMessage = await prisma.whatsappMessage.create({
      data: {
        wppMessageId: uuidv4(),              // <--- Fundamental!
        whatsappSessionId: sessionId,
        from,
        to,
        body,
        isFromMe,
        timestamp: new Date(),
      },
    });

    // 3️⃣ Envia para fila IA (BullMQ) para processamento assíncrono
    await iaProcessingQueue.add('process-message', {
      messageId: newMessage.id,
      workspaceId,
    });

    // 4️⃣ Logging estruturado de rastreio do pipeline
    console.log('[IA_PIPELINE] Job IA adicionado à fila:', { messageId: newMessage.id, workspaceId });
    console.log('[IA_PIPELINE] Mensagem persistida e enfileirada IA:', {
      messageId: newMessage.id,
      from,
      to,
    });

    // 5️⃣ Placeholder para fallback (notificar operador humano, se necessário)
    // Aqui pode-se acionar integração para casos de erro/abuso ou regras de negócio.

    // 6️⃣ Resposta rápida (async, sem aguardar IA)
    return res.status(201).json({
      success: true,
      messageId: newMessage.id,
      routed: 'queued-for-IA',
    });

  } catch (error) {
    // Logging robusto de erro
    console.error('[IA_PIPELINE] Erro no pipeline:', error);
    return res.status(500).json({ error: 'Erro ao processar mensagem' });
  }
}
