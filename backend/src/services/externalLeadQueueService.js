/**
 * =============================================================================
 * backend/src/services/externalLeadQueueService.js
 * -----------------------------------------------------------------------------
 * Serviço de enfileiramento de leads externos na fila dedicada BullMQ.
 * =============================================================================
 */
import { externalLeadQueue } from '../queues/externalLeadQueue.js';

/**
 * Enfileira um lead externo para processamento assíncrono e isolado.
 * @param {Object} lead - Lead já validado e normalizado pelo parser.
 * @param {Object} integration - Configuração da integração (ex: campanha vinculada, origem).
 */
export async function queueExternalLead(lead, integration) {
  await externalLeadQueue.add('external-lead', {
    lead,
    integrationId: integration.id,
    campaignId: integration.linkedCampaignId || null,
    receivedAt: new Date().toISOString(),
    raw: lead.raw, // mantém payload original para auditoria
  });
}
