/**
 * =============================================================================
 * backend/src/services/campaignEnrichmentService.js
 * -----------------------------------------------------------------------------
 * OBJETIVO:
 * Serviço para enriquecer automaticamente os campos de contexto da campanha
 * (description, benefits, faq) utilizando LLM (ex: Gemini, OpenAI, etc).
 * Garante que toda campanha tenha informações ricas para IA, chatbot e UX,
 * mesmo que o usuário preencha parcialmente os campos.
 *
 * - Enriquecimento é feito somente para campos em branco.
 * - Usa workspaceId para IA multi-tenant.
 * - Suporta skipIfNoProvider para não quebrar quando não houver provider.
 * =============================================================================
 */

import { getLLMCompletion } from "./llmService.js"; // Função utilitária para chamada à IA

/**
 * Enriquecer campos da campanha via LLM, se vierem vazios.
 *
 * @param {Object} params
 * @param {string}  params.nome                  - Nome da campanha (sempre preenchido)
 * @param {string=} params.description           - Descrição (opcional)
 * @param {string=} params.benefits              - Benefícios (opcional)
 * @param {string=} params.faq                   - FAQ (opcional)
 * @param {string|number=} params.workspaceId    - ID do workspace (multi-tenant)
 * @param {boolean=} params.skipIfNoProvider     - Se true, não chama IA se faltar provider/workspace
 * @returns {Promise<Object>}                    - Campos enriquecidos (ou originais/fallback)
 */
export async function enrichCampaignFields({
  nome,
  description,
  benefits,
  faq,
  workspaceId,
  skipIfNoProvider = false,
}) {
  // Inicializa com o que já veio
  let enriched = { description, benefits, faq };

  console.log("[ENRICH][CTX]", { nome, workspaceId });

  // Se for para ignorar quando não houver provider/workspace, faça fallback seguro
  const shouldSkip =
    skipIfNoProvider && (!workspaceId || workspaceId === "0" || workspaceId === 0);

  // Helper: tenta completar via LLM com fallback silencioso quando skipIfNoProvider=true
  const safeLLM = async (prompt, fallback) => {
    if (shouldSkip) return fallback;
    try {
      const out = await getLLMCompletion(prompt, workspaceId);
      return (out ?? "").toString().trim() || fallback;
    } catch (e) {
      console.warn("[ENRICH] Falha ao chamar LLM, usando fallback:", e?.message);
      if (skipIfNoProvider) return fallback;
      // se não for para pular, propague para visibilidade do erro
      throw e;
    }
  };

  // Descrição
  if (!enriched.description || !enriched.description.trim()) {
    enriched.description = await safeLLM(
      `Crie uma descrição objetiva e persuasiva para a campanha "${nome}" para apresentação inicial a um cliente em potencial.`,
      nome // fallback mínimo aceitável
    );
  }

  // Benefícios
  if (!enriched.benefits || !enriched.benefits.trim()) {
    enriched.benefits = await safeLLM(
      `Liste, em tópicos curtos e claros, os principais benefícios para um lead interessado na campanha "${nome}".`,
      "" // fallback vazio
    );
  }

  // FAQ
  if (!enriched.faq || !enriched.faq.trim()) {
    enriched.faq = await safeLLM(
      `Escreva até 5 perguntas frequentes com respostas curtas sobre a campanha "${nome}".`,
      "" // fallback vazio
    );
  }

  console.log("[ENRICH] Enriquecimento final:", enriched);
  return enriched;
}
