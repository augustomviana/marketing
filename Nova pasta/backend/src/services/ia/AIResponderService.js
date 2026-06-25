/**
 * =============================================================================
 * backend/src/services/ia/AIResponderService.js
 * -----------------------------------------------------------------------------
 * Serviço para gerar respostas automáticas usando o provider de IA configurado.
 *
 * ALTERAÇÕES-CHAVE (fix definitivo do "models/undefined"):
 * - NÃO consulta AiConfig diretamente.
 * - NÃO chama provider.generateResponse() diretamente.
 * - DELEGA para generateAIResponse() em iaProviderService.js,
 *   que resolve provider, normaliza options (model/temperature/maxTokens),
 *   aplica defaults e trata erros/timeout.
 *
 * Funções:
 * - Gera uma resposta com base na mensagem atual e contexto (histórico).
 * - Retorna metadados úteis (model, timestamp).
 * =============================================================================
 */

import { generateAIResponse } from '../config/iaProviderService.js';

/**
 * Gera uma resposta automática a partir de mensagem e histórico
 *
 * @param {Object} params
 * @param {string} params.workspaceId - ID do tenant
 * @param {string} params.message - Última mensagem recebida
 * @param {string[]} [params.history] - Histórico de mensagens anteriores
 * @returns {Promise<{ success: boolean, response: string|null, model?: string, reason?: string, timestamp?: Date }>}
 */
export async function generateAutomatedResponse({ workspaceId, message, history = [] }) {
  // Valida entrada
  if (!message || typeof message !== 'string' || !message.trim()) {
    return { success: false, response: null, reason: 'EMPTY_MESSAGE' };
  }
  if (!workspaceId) {
    return { success: false, response: null, reason: 'MISSING_WORKSPACE' };
  }

  try {
    // Monta contexto de até 5 mensagens anteriores (barato e suficiente)
    const historyPrompt = (history || [])
      .slice(-5)
      .map((text, i) => `Mensagem ${i + 1}: "${String(text)}"`)
      .join('\n');

    const prompt = `
Você é um assistente virtual para WhatsApp.
Use tom educado, profissional e direto.
Responda a seguinte mensagem considerando o contexto anterior.

${historyPrompt ? `Histórico:\n${historyPrompt}\n` : ''}
Mensagem atual:
"${message}"

Responda de forma breve, clara e útil.
`.trim();

    // 🔑 Delegação para o serviço robusto (garante model/temperature/maxTokens)
    const { response, model, error, warning } = await generateAIResponse({
      workspaceId,
      prompt,
      // (Opcional) overrides por chamada:
      // model: 'gemini-1.5-flash', temperature: 0.7, maxTokens: 256
    });

    if (!response) {
      // Encaminha motivo claro para o chamador (Rate limit, auth, disabled, etc.)
      return { success: false, response: null, reason: error || warning || 'FAILED' };
    }

    return {
      success: true,
      response: response.trim(),
      model,
      timestamp: new Date(),
    };
  } catch (err) {
    console.error('❌ [AIResponderService] Erro inesperado:', err);
    return { success: false, response: null, reason: 'UNHANDLED_ERROR' };
  }
}
