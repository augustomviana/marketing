

/**
 * =============================================================================
 * AuditLoggerService.js
 * -----------------------------------------------------------------------------
 * Serviço de auditoria de decisões automatizadas (IA ou regras).
 * - Grava logs na tabela `aiAuditLog`
 * - Suporta rastreabilidade LGPD, compliance e debugging
 * - Nunca interrompe o fluxo principal mesmo com erro
 *
 * Local: backend/src/services/ia/AuditLoggerService.js
 * =============================================================================
 */

import { prisma } from '../../prisma.js';

/**
 * Registra evento de auditoria sobre decisão automatizada (IA ou regra).
 *
 * @param {Object} params
 * @param {string|null} params.userId         - (opcional) ID do operador humano
 * @param {string} params.action              - Código da ação ex: "IA_INTENT_CLASSIFIED"
 * @param {string|null} params.entity         - Entidade de origem (ex: WhatsappMessage)
 * @param {string|null} params.entityId       - ID da entidade
 * @param {Object} [params.payload]           - Input/output (prompt, resposta etc)
 * @param {string|null} [params.aiDecision]   - Valor final da decisão
 * @param {string|null} [params.aiVersion]    - Modelo da IA
 * @param {number|null} [params.aiScore]      - Confiança (se aplicável)
 *
 * @returns {Promise<Object>} { success, error? }
 */
export async function logAuditEvent({
  userId = null,
  action,
  entity = null,
  entityId = null,
  payload = {},
  aiDecision = null,
  aiVersion = null,
  aiScore = null,
}) {
  if (!action) {
    console.warn('⚠️ [AuditLogger] action obrigatório ausente. Ignorando auditoria.');
    return { success: false, reason: 'MISSING_ACTION' };
  }

  try {
    await prisma.aiAuditLog.create({
      data: {
        userId,
        action,
        entity,
        entityId,
        payload,
        aiDecision,
        aiVersion,
        aiScore,
        timestamp: new Date(),
      },
    });

    return { success: true };
  } catch (err) {
    console.error('❌ [AuditLogger] Falha ao registrar auditoria:', err);
    return { success: false, error: err.message };
  }
}
