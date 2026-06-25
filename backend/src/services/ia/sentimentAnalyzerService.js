/**
 * =============================================================================
 * SentimentAnalyzerService.js
 * -----------------------------------------------------------------------------
 * Serviço de análise de sentimento via IA.
 * Utiliza o provedor configurado dinamicamente para o workspace.
 *
 * Classificações possíveis:
 * - Positivo
 * - Neutro
 * - Negativo
 * - Alerta
 *
 * Salva decisão e entrada/saída na auditoria para rastreabilidade.
 *
 * Local: backend/src/services/ia/SentimentAnalyzerService.js
 * =============================================================================
 */

import { prisma } from '../../prisma.js';
import { getIAProvider } from './providerService.js';
import { logAuditEvent } from './AuditLoggerService.js';

/**
 * Analisa o sentimento de uma mensagem usando IA.
 *
 * @param {Object} params
 * @param {string} params.workspaceId - ID do tenant
 * @param {string} params.message - Mensagem a ser classificada
 * @param {string} [params.userId] - (opcional) para auditoria
 * @param {string} [params.messageId] - (opcional) para auditoria
 */
export async function analyzeSentiment({ workspaceId, message, userId = null, messageId = null }) {
  if (!message || message.trim() === '') {
    return {
      success: false,
      sentiment: null,
      reason: 'EMPTY_MESSAGE',
    };
  }

  try {
    // Busca configuração ativa de IA
    const config = await prisma.aiConfig.findFirst({
      where: {
        workspaceId,
        enabled: true,
        apiKey: { not: '' },
      },
    });

    if (!config) {
      return {
        success: false,
        sentiment: null,
        reason: 'NO_AI_CONFIG',
      };
    }

    const provider = getIAProvider(config);

    const prompt = `
Você é um analisador de sentimento para mensagens de WhatsApp.
Classifique a seguinte mensagem como uma das opções abaixo:
- Positivo
- Neutro
- Negativo
- Alerta

Responda com apenas UMA palavra. Não forneça explicações.

Mensagem:
"${message}"
`;

    const result = await provider.generateResponse(prompt);

    const sentiment = result.success && result.response
      ? result.response.trim().toLowerCase().replace(/[^\w\s]/g, '')
      : null;

    // 🔎 Auditoria da decisão
    await logAuditEvent({
      userId,
      action: 'IA_SENTIMENT_ANALYZED',
      entity: 'WhatsappMessage',
      entityId: messageId,
      payload: {
        prompt,
        message,
        aiRaw: result,
        sentiment,
      },
      aiDecision: sentiment,
      aiVersion: result.model || null,
    });

    return {
      success: !!sentiment,
      sentiment,
      provider: result.provider,
      model: result.model,
      configId: config.id,
      timestamp: new Date(),
      reason: result.reason || null,
    };
  } catch (err) {
    console.error('❌ [analyzeSentiment] Erro inesperado:', err);
    return {
      success: false,
      sentiment: null,
      reason: 'UNHANDLED_ERROR',
    };
  }
}
