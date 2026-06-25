/**
 * =============================================================================
 * backend/src/jobs/workers/processMessageWorker.js
 * -----------------------------------------------------------------------------
 * Worker BullMQ para processamento IA de mensagens WhatsApp
 * - Orquestra classificação de intenção, análise de sentimento e resposta automática.
 * - Persiste resultado no banco.
 * - Registra auditoria detalhada.
 * - Envia resposta IA via WhatsApp, se aplicável.
 * - Usa o factory central de BullMQ (config/bullmq.js).
 * =============================================================================
 */

import { createWorker } from '../../config/bullmq.js';
import { prisma } from '../../prisma.js';

import { classifyIntent } from '../../services/ia/intentClassifierService.js';
import { analyzeSentiment } from '../../services/ia/sentimentAnalyzerService.js';
import { generateAutomatedResponse } from '../../services/ia/AIResponderService.js';
import { logAuditEvent } from '../../services/ia/AuditLoggerService.js';
import { sendMessage } from '../../services/whatsappSessionService.js';

// Nome padrão da fila BullMQ para IA
const QUEUE_NAME = 'iaProcessingQueue';

// Log de inicialização do worker BullMQ
console.log(`[ProcessMessageWorker] Inicializando worker BullMQ na fila: ${QUEUE_NAME}`);

/**
 * Função principal de processamento dos jobs da fila.
 */
export const processMessageWorker = createWorker(
  QUEUE_NAME,
  async (job) => {
    console.log("[ProcessMessageWorker] Job recebido:", job.data);

    const { messageId, workspaceId } = job.data;

    if (!messageId || !workspaceId) {
      console.warn('[ProcessMessageWorker] Job missing data.');
      return;
    }

    // Carrega mensagem do banco
    const messageRecord = await prisma.whatsappMessage.findUnique({
      where: { id: messageId },
    });

    if (!messageRecord || !messageRecord.body) {
      console.warn('[ProcessMessageWorker] Message not found or empty.');
      return;
    }

    const messageText = messageRecord.body;
    const sessionId = messageRecord.whatsappSessionId;
    const recipient = messageRecord.from;

    // Classificação de intenção
    const intentResult = await classifyIntent({ workspaceId, message: messageText });
    const intent = intentResult.success ? intentResult.intent : null;

    // Análise de sentimento
    const sentimentResult = await analyzeSentiment({ workspaceId, message: messageText });
    const sentiment = sentimentResult.success ? sentimentResult.sentiment : null;

    // Geração de resposta IA (opcional)
    const aiResponseResult = await generateAutomatedResponse({
      workspaceId,
      message: messageText,
    });
    const aiResponse = aiResponseResult.success ? aiResponseResult.response : null; 
    console.log('[ProcessMessageWorker] aiResponse:', aiResponse);

    // Atualiza mensagem no banco
    await prisma.whatsappMessage.update({
      where: { id: messageId },
      data: {
        intent,
        sentiment,
        aiResponse,
        processedBy: 'ia',
      },
    });

    // Monta snapshot completo do contexto para auditoria
    const auditPayload = {
      input: {
        messageId,
        workspaceId,
        messageText,
        sessionId,
        recipient,
      },
      classification: {
        intentResult,
        sentimentResult,
      },
      ai: {
        aiResponseResult,
        usedProvider: aiResponseResult?.provider || 'unknown',
        usedModel: aiResponseResult?.model || 'unknown',
        params: aiResponseResult?.params || {},
      },
      output: {
        intent,
        sentiment,
        aiResponse,
      },
      timestamp: new Date().toISOString(),
      error: aiResponseResult?.error || null,
    };

    await logAuditEvent({
      userId: 'system',
      action: 'IA_MESSAGE_PROCESSED',
      entity: 'WhatsappMessage',
      entityId: messageId,
      payload: auditPayload,
      aiDecision: intent || 'UNKNOWN',
      aiVersion: aiResponseResult?.model || 'v1',
      aiScore: aiResponseResult?.score || null,
    });

    console.log(`[ProcessMessageWorker] ✅ Processed message ${messageId}`);

    // Enviar resposta IA via WhatsApp, se existir
    if (aiResponse) {
      console.log('[ProcessMessageWorker] Enviando resposta IA pelo WhatsApp:', {
        sessionId, recipient, aiResponse
      });
      try {
        await sendMessage(sessionId, recipient, aiResponse);
        console.log(
          `[ProcessMessageWorker] ✅ AI response sent to ${recipient}`
        );
      } catch (err) {
        console.error(
          `[ProcessMessageWorker] ❌ Failed to send AI response to ${recipient}:`,
          err
        );
      }
    }
  }
  // Configuração BullMQ central já embutida via factory
);
