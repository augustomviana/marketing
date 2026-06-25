/**
 * semanticSearchService.js
 * ---------------------------------------------------------------
 * Serviço de Busca Semântica via IA (RAG-ready)
 * - Usa iaProviderService para múltiplos providers
 * - Modular e plugável
 * - Fallback seguro
 * ---------------------------------------------------------------
 */

import { generateAIResponse } from './iaProviderService.js';

export async function semanticSearch({ workspaceId, userQuery, conversationHistory = [] }) {
  if (!userQuery || userQuery.trim() === '') {
    return {
      success: false,
      result: null,
      reason: 'EMPTY_QUERY',
    };
  }

  // Limitar histórico para evitar prompt gigante
  let historyContext = '';
  if (conversationHistory && conversationHistory.length > 0) {
    historyContext = conversationHistory
      .slice(-20)
      .map((item, idx) => `Mensagem ${idx + 1}: "${item}"`)
      .join('\n');
  }

  const prompt = `
Você é um assistente de busca semântica em um histórico de conversas de WhatsApp.
Responda à consulta do usuário com base no contexto abaixo.

Contexto:
${historyContext ? historyContext : 'Sem histórico disponível.'}

Consulta:
"${userQuery}"

Responda de forma clara e direta. Use apenas as informações relevantes do contexto. Se não souber, diga "Não encontrado".
`;

  const aiResult = await generateAIResponse({
    workspaceId,
    prompt,
  });

  if (!aiResult.success || !aiResult.response) {
    return {
      success: false,
      result: null,
      reason: aiResult.reason || 'IA_FAILED',
    };
  }

  const result = aiResult.response.trim();

  return {
    success: true,
    result,
  };
}
