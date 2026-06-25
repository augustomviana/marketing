// backend/src/services/auditService.js

import { prisma } from '../prisma.js';

/**
 * Registra ação de auditoria no banco de dados (AuditLog)
 * e também loga no console para debugging em dev.
 * Não bloqueia fluxo principal caso haja erro.
 * 
 * @param {Object} params
 * @param {string} params.userId    - ID do usuário (pode ser 'system')
 * @param {string} params.action    - Ação realizada
 * @param {string} params.entity    - Entidade relacionada ('contact', 'group', etc)
 * @param {string} params.entityId  - ID da entidade afetada; se vier nulo ou indefinido,
 *                                     será registrado como 'SYNC'
 * @param {Object} params.payload   - Payload extra relevante para auditoria
 */
export async function logAudit({
  userId    = 'system',
  action,
  entity,
  entityId,
  payload    = {}
}) {
  // Garante que entityId não seja null/undefined antes do create
  const safeEntityId = entityId ?? 'SYNC';

  // Log local para debug
  console.log("[AUDIT]", { userId, action, entity, entityId: safeEntityId, payload });

  try {
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        entity,
        entityId:  safeEntityId,
        payload,
      }
    });
  } catch (err) {
    // Nunca bloqueie o fluxo principal se o log falhar!
    console.error(
      '❌ Erro ao registrar log de auditoria:',
      err,
      { userId, action, entity, entityId: safeEntityId, payload }
    );
  }
}
