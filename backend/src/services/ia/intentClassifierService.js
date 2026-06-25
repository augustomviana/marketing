/**
 * =============================================================================
 * IntentClassifierService.js
 * -----------------------------------------------------------------------------
 * Serviço responsável por classificar a intenção de uma mensagem textual,
 * utilizando o provedor de IA configurado para o workspace.
 *
 * A intenção pode ser uma das seguintes categorias:
 * - Saudação, Dúvida, Suporte, Reclamação, Venda, Cancelamento, Outro
 *
 * Este serviço:
 * - Consulta dinamicamente o provedor de IA via banco de dados
 * - Gera o prompt de classificação e obtém resposta curta e objetiva
 * - Retorna apenas a intenção dominante em texto plano
 *
 * Requisitos:
 * - A configuração da IA (AIConfig) deve estar ativa e válida
 * - O provider deve estar implementado (Gemini, OpenAI, etc.)
 *
 * Local: backend/src/services/ia/IntentClassifierService.js
 * =============================================================================
 */

import { prisma } from '../../prisma.js';
import { getIAProvider } from './providerService.js';

/**
 * Classifica a intenção da mensagem do usuário usando IA.
 *
 * @param {Object} params
 * @param {string} params.workspaceId - ID do workspace (tenant)
 * @param {string} params.message - Mensagem a ser analisada
 *
 * @returns {Promise<{ success: boolean, intent: string|null, reason?: string }>}
 */
export async function classifyIntent({ workspaceId, message }) {
  // Validação básica
  if (!message || message.trim() === '') {
    return {
      success: false,
      intent: null,
      reason: 'EMPTY_MESSAGE',
    };
  }

  try {
    // Busca configuração ativa de IA para o workspace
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
        intent: null,
        reason: 'NO_AI_CONFIG',
      };
    }

    // Cria instância do provider correto (OpenAI, Gemini, etc.)
    const provider = getIAProvider(config);

    // Prompt objetivo: força a IA a responder com apenas uma categoria
    const prompt = `
Você é um classificador de intenção para mensagens de WhatsApp.
Classifique a mensagem abaixo em uma das seguintes categorias:
- Saudação
- Dúvida
- Suporte
- Reclamação
- Venda
- Cancelamento
- Outro

Responda com apenas UMA palavra correspondente à intenção.
Não forneça explicações, apenas a intenção.

Mensagem:
"${message}"
`;

    // Chamada à IA
    const result = await provider.generateResponse(prompt);

    // Sanitização da resposta da IA (remoção de pontuações e espaços)
    const intent = result.success && result.response
      ? result.response.trim().toLowerCase().replace(/[^\w\s]/g, '')
      : null;

    // Log interno de rastreamento
    console.log(`🧠 [classifyIntent] "${message}" → Intenção detectada: ${intent}`);

    return {
      success: !!intent,
      intent,
      reason: result.reason || null,
    };

  } catch (error) {
    console.error('❌ [classifyIntent] Erro inesperado:', error);
    return {
      success: false,
      intent: null,
      reason: 'UNHANDLED_ERROR',
    };
  }
}
