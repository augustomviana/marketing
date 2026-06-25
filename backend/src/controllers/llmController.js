/**
 * =============================================================================
 * backend/src/controllers/llmController.js
 * -----------------------------------------------------------------------------
 * Controller responsável por orquestrar o envio de mensagem inicial automatizada
 * via LLM (IA generativa) para um lead em uma campanha.
 *
 * - Recebe leadId, campaignId e contexto extra via req.body
 * - Aciona pipeline real de IA (não mock, sem testes)
 * - Responde ao frontend com mensagem gerada/enviada
 * - Tratamento robusto de erros e validação de entrada
 * - LOGs detalhados em cada etapa do fluxo.
 * =============================================================================
 */

import { sendInitialLLMMessage } from "../services/llmService.js";

/**
 * Endpoint: POST /api/llm/send-initial-message
 *
 * Request body:
 * {
 *   "leadId": 123,
 *   "campaignId": 321,
 *   "context": { ... }
 * }
 *
 * Response:
 * {
 *   "mensagem": "Mensagem gerada...",
 *   "usedModel": "openai/gpt-3.5-turbo" // (se aplicável)
 * }
 */
export async function sendInitialMessageLLM(req, res) {
  const requestId = `${Date.now()}-${Math.floor(Math.random() * 1e5)}`;

  try {
    const { leadId, campaignId, context } = req.body;

    // [LOG] Recebimento da requisição
    console.log(`[LLMController][${requestId}] Nova requisição de mensagem inicial | LeadID=${leadId} | CampaignID=${campaignId} | Context=`, context);

    // Validação básica
    if (!leadId || !campaignId) {
      console.warn(`[LLMController][${requestId}] Requisição inválida: leadId ou campaignId ausentes`);
      return res.status(400).json({ error: "leadId e campaignId são obrigatórios." });
    }

    // (Opcional) Valide permissões/escopo do usuário aqui
    // if (!req.user || !usuarioTemAcesso(...)) { ... }

    // [LOG] Iniciando pipeline de geração de mensagem LLM
    console.log(`[LLMController][${requestId}] Iniciando pipeline sendInitialLLMMessage`);

    // Gera, envia e retorna mensagem inicial via LLM ou template
    const result = await sendInitialLLMMessage({ leadId, campaignId, context });

    // [LOG] Sucesso - mensagem enviada/gerada
    console.log(`[LLMController][${requestId}] Mensagem inicial gerada/enviada com sucesso para LeadID=${leadId} | CampaignID=${campaignId}`);
    console.log(`[LLMController][${requestId}] Resultado:`, result);

    // Responde sucesso para o frontend
    return res.json(result);
  } catch (error) {
    // [LOG] Erro capturado
    console.error(`[LLMController][${requestId}] Erro no envio da mensagem inicial:`, error);
    res.status(500).json({ error: "Erro ao enviar mensagem inicial", detail: error.message });
  }
}
