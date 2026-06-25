//backend/src/controllers/webhook/whatsappWebhookController.js

/**
 * =============================================================================
 * Controller: whatsappWebhookController
 * -----------------------------------------------------------------------------
 * OBJETIVO:
 * - Processar mensagens recebidas do provider WhatsApp (webhook inbound).
 * - Normalizar, registrar e orquestrar respostas automáticas via LLM,
 *   respeitando opt-out e política de campanha.
 * - Garantir persistência idempotente do histórico de conversas para o lead.
 * 
 * USO:
 * - Endpoint típico: POST /api/webhook/whatsapp
 * - Recebe payload do provedor (Ex: { from, body, timestamp, campaignId, sessionId })
 * - Integra com pipeline de automação LLM quando habilitado na campanha.
 * 
 * RESPONSABILIDADES:
 * 1. Normalizar número de telefone.
 * 2. Localizar Lead (e campanha), validando opt_out.
 * 3. Garantir existência de Conversation.
 * 4. Persistir mensagem inbound.
 * 5. Se política da campanha ativa LLM, processar resposta automática:
 *    - Orquestrar LLM para gerar resposta, enviar via WhatsApp,
 *      e registrar no histórico.
 * 6. Garantir robustez, logging e retorno seguro.
 * 
 * NOTA:
 * - NÃO deve enviar resposta para leads com opt_out=true.
 * - Integra com services existentes: llmService, whatsappSessionService, conversationService.
 * =============================================================================
 */

import { prisma } from "../../prisma.js";
import { processLLMReply } from "../../services/llmService.js"; // Função do orquestrador LLM
import { sendMessage } from "../../services/whatsappSessionService.js";
import { ensureConversation } from "../../services/conversationService.js";

/**
 * Utilitário para normalizar número de telefone para formato puro (E.164).
 * Ex: "5511987654321@c.us" → "5511987654321"
 */
function normalizeNumber(num) {
  if (!num) return "";
  return num.replace(/\D/g, "");
}

/**
 * Handler principal do webhook WhatsApp.
 * 
 * @param {Request} req - Express request, com payload { from, body, timestamp, campaignId, sessionId }
 * @param {Response} res - Express response
 */
export async function whatsappWebhookHandler(req, res) {
  try {
    const { from, body, timestamp, campaignId, sessionId } = req.body;
    const number = normalizeNumber(from);

    // === 1. Busca Lead pelo número e campanha, respeita opt_out
    const lead = await prisma.lead.findFirst({
      where: { whatsapp: number, campanha_id: campaignId }
    });

    if (!lead) {
      console.warn(`[webhook] Lead não encontrado para número: ${number} e campanha: ${campaignId}`);
      return res.status(200).send("IGNORED");
    }
    if (lead.opt_out) {
      console.info(`[webhook] Lead ${lead.id} opt-out. Mensagem ignorada.`);
      return res.status(200).send("IGNORED");
    }

    // === 2. Garante Conversation (cria/recupera histórico)
    const conversation = await ensureConversation(number, campaignId);

    // === 3. Persiste mensagem inbound no histórico
    const savedMsg = await prisma.message.create({
      data: {
        lead_id: lead.id,
        conversation_id: conversation.id,
        mensagem: body,
        status: "received",
        enviado_em: new Date(timestamp * 1000), // Ajuste se timestamp vem em segundos
        direction: "inbound",
        is_automatic: false,
      },
    });

    // === 4. Se campanha tem LLM ativa, orquestra resposta automática
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (campaign.llm_system_prompt) {
      try {
        const reply = await processLLMReply({ lead, campaign, message: body });
        if (reply && reply.length > 0) {
          // Envia resposta automática via WhatsApp
          await sendMessage(conversation.sessionId, number, reply);

          // Registra outbound automático
          await prisma.message.create({
            data: {
              lead_id: lead.id,
              conversation_id: conversation.id,
              mensagem: reply,
              status: "sent",
              enviado_em: new Date(),
              direction: "outbound",
              is_automatic: true,
            },
          });
        }
      } catch (err) {
        // Garante robustez: erro no LLM não deve quebrar webhook
        console.error("[webhook] Erro no processamento LLM:", err);
      }
    }

    // === 5. Responde com sucesso
    res.status(200).send("OK");
  } catch (err) {
    console.error("[whatsappWebhookHandler] erro:", err);
    res.status(500).send("ERROR");
  }
}
