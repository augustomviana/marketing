/**
 * =============================================================================
 * backend/src/services/ia/providers/OpenAIIntentClassifier.js
 * --------------------------------------------------------------------------
 * Estratégia de classificação de intenção via OpenAI.
 *
 * - Integração isolada para chamadas ao provedor OpenAI.
 * - Permite fallback e tracking separado para múltiplos providers.
 * - Gera apenas a intenção como resposta (uma palavra).
 *
 * =============================================================================
 */

import { getAiConfigForWorkspace } from "../config/aiConfigService.js";
import { callOpenAI } from "../clients/openaiClient.js";

/**
 * Classifica a intenção da mensagem usando o modelo OpenAI (GPT).
 *
 * @param {Object} params
 * @param {string} params.workspaceId  - Workspace que está usando o serviço
 * @param {string} params.message      - Mensagem original enviada pelo usuário
 * @returns {Promise<{ success: boolean, intent?: string, reason?: string }>}
 */
export async function classifyIntentWithOpenAI({ workspaceId, message }) {
  if (!message || message.trim() === "") {
    return { success: false, reason: "EMPTY_MESSAGE" };
  }

  try {
    // Obter config da IA do workspace (API Key, modelo, etc)
    const aiConfig = await getAiConfigForWorkspace(workspaceId, "openai");

    if (!aiConfig || !aiConfig.apiKey) {
      return { success: false, reason: "MISSING_API_KEY" };
    }

    const prompt = `
Você é um classificador de intenção para mensagens no WhatsApp.
Classifique a mensagem abaixo em uma única palavra (sem explicações) dentre:

- Saudação
- Dúvida
- Suporte
- Reclamação
- Venda
- Cancelamento
- Outro

Mensagem:
"${message}"
`;

    const result = await callOpenAI({
      apiKey: aiConfig.apiKey,
      model: aiConfig.model || "gpt-3.5-turbo",
      prompt,
    });

    if (!result.success || !result.response) {
      return { success: false, reason: result.reason || "NO_RESPONSE" };
    }

    const intent = result.response.trim();
    return { success: true, intent };
  } catch (err) {
    console.error("❌ [OpenAIIntentClassifier] Erro:", err);
    return { success: false, reason: "EXCEPTION" };
  }
}
