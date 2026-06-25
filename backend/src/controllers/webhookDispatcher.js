/**
 * =============================================================================
 * backend/src/controllers/webhookDispatcher.js
 * -----------------------------------------------------------------------------
 * Controller universal de webhooks de integrações externas.
 * - Recebe webhooks via POST /api/webhooks/inbound/:integrationId
 * - Identifica o tipo de integração pelo ID e pelo parserType cadastrado.
 * - Encaminha a payload para o parser correto.
 * - Gera log de auditoria de recebimento.
 * - Prepara estrutura para autenticação e segurança (HMAC).
 * =============================================================================
 */

import { getIntegrationById } from '../services/integrationService.js'; // Serviço para buscar config da integração
import { parsers } from '../parsers'; // Coleção de parsers disponíveis
import { queueExternalLead } from '../services/externalLeadQueueService.js'; // Enfileiramento assíncrono
// import { verifyWebhookSignature } from '../utils/webhookSecurity.js'; // Validação HMAC (implementaremos na próxima parte)

export async function inboundWebhookDispatcher(req, res) {
  try {
    const { integrationId } = req.params;
    const rawPayload = req.body;

    // Busca config da integração (deveria incluir parserType, segredo, campanha vinculada, etc)
    const integration = await getIntegrationById(integrationId);

    if (!integration) {
      return res.status(404).json({ error: "Integração não encontrada" });
    }

    // TODO: Implementar verificação de assinatura HMAC
    // const isSignatureValid = verifyWebhookSignature(req, integration.secret);
    // if (!isSignatureValid) {
    //   return res.status(401).json({ error: "Assinatura de webhook inválida" });
    // }

    // Seleciona parser pelo tipo cadastrado na integração
    const { parserType } = integration;
    const parser = parsers[parserType];

    if (!parser) {
      return res.status(400).json({ error: `Parser não implementado para type: ${parserType}` });
    }

    // Processa a payload usando o parser padrão
    let parsedLead;
    try {
      parsedLead = parser.parse(rawPayload, integration);
    } catch (err) {
      console.error(`[WebhookDispatcher] Erro ao parsear payload:`, err);
      return res.status(400).json({ error: "Payload inválida para este parser" });
    }

    // Enfileira o lead para processamento assíncrono e seguro
    await queueExternalLead(parsedLead, integration);

    // TODO: Gerar log de auditoria detalhado

    return res.json({ success: true });
  } catch (err) {
    console.error("[inboundWebhookDispatcher]", err);
    return res.status(500).json({ error: err.message });
  }
}
