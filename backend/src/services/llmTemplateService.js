// backend/src/services/llmTemplateService.js

/**
 * =============================================================================
 * Serviço: buildInitialMessage
 * -----------------------------------------------------------------------------
 * Gera o texto da mensagem inicial para leads de campanha.
 * - Usa template (placeholders: {{nome}}, {{campanha}}, etc).
 * - Se disponível, refina via LLM (usando llm_system_prompt da campanha).
 * - Compatível com fallback seguro.
 * - NÃO destrói módulos legados.
 * =============================================================================
 */

import { generateAIResponse } from './config/iaProviderService.js'; // Correção do import, removendo callLLM inexistente

/**
 * Substitui placeholders do template pelos valores do lead/campanha.
 * Exemplo: "Olá, {{nome}}, seja bem-vindo à {{campanha}}!"
 * @param {string} template
 * @param {object} data
 * @returns {string}
 */
function fillTemplate(template, data) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => data[key] || "");
}

/**
 * Função principal do serviço: monta a mensagem inicial para o lead.
 * @param {object} params
 *   - template: string (ex: "Olá {{nome}}")
 *   - lead: { nome, ... }
 *   - campaign: { nome, llm_system_prompt, workspaceId, id, ... }
 * @returns {Promise<string>}
 */
export async function buildInitialMessage({ template, lead, campaign }) {
  const baseMessage = fillTemplate(template, {
    nome: lead.nome,
    campanha: campaign.nome,
    // ...adicione outros campos conforme necessidade futura
  });

  // Se campanha tem prompt LLM, tenta refinar a mensagem
  if (campaign.llm_system_prompt) {
    try {
      // Prompt robusto para LLM, concatenando instrução customizada + contexto real
      const llmPrompt = [
        campaign.llm_system_prompt,
        '',
        `Mensagem base: "${baseMessage}"`,
        `Nome: ${lead.nome}`,
        `Campanha: ${campaign.nome}`,
        // ...adicione mais contexto se necessário
      ].join('\n');

      const llmResult = await generateAIResponse({
        workspaceId: campaign.workspaceId || String(campaign.id) || "default",
        prompt: llmPrompt,
      });

      if (llmResult && llmResult.response && llmResult.response.length > 10) {
        return llmResult.response.trim();
      }
    } catch (err) {
      // Log detalhado para troubleshooting, sem abortar pipeline
      console.warn("[buildInitialMessage] Falha ao gerar mensagem via LLM, fallback para template:", err);
    }
  }

  // Fallback seguro: retorna só o template preenchido (garante nunca vazar erro para fora)
  return baseMessage;
}
