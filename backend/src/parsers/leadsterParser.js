/**
 * =============================================================================
 * backend/src/parsers/leadsterParser.js
 * -----------------------------------------------------------------------------
 * Parser para webhooks Leadster.
 * Interface padrão:
 *    - function parse(payload, integrationConfig): LeadDTO
 * =============================================================================
 */

export default {
  parse(payload, integrationConfig) {
    // Validação/transformação básica. Implemente extração real conforme o schema Leadster
    if (!payload.nome || !payload.telefone) {
      throw new Error("Payload Leadster inválida: campos obrigatórios ausentes");
    }
    return {
      name: payload.nome,
      phone: payload.telefone,
      email: payload.email || null,
      source: "leadster",
      campaignId: integrationConfig.linkedCampaignId,
      receivedAt: new Date(),
      raw: payload, // Armazene sempre o raw para auditoria
    };
  },
};
