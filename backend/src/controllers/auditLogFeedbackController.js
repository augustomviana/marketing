/**
 * =============================================================================
 * backend/src/controllers/auditLogFeedbackController.js
 * -----------------------------------------------------------------------------
 * Endpoint seguro para registrar feedback do operador sobre decisão/sugestão IA
 * - PATCH /api/audit-log/:id/feedback
 * - Body: { feedback: 'ACCEPTED'|'REJECTED', feedbackBy: userId }
 * - Atualiza feedback, feedbackAt e feedbackBy no AuditLog/AiAuditLog
 * =============================================================================
 */

import { prisma } from '../../prisma.js';

export async function patchAuditLogFeedback(req, res) {
  try {
    const { id } = req.params;
    const { feedback, feedbackBy } = req.body;
    const allowed = ['ACCEPTED', 'REJECTED'];

    if (!id || !feedback || !allowed.includes(feedback)) {
      return res.status(400).json({ error: 'Parâmetros inválidos.' });
    }

    // Descobre se é AuditLog ou AiAuditLog pelo ID (simples/efetivo)
    let updatedLog = await prisma.aiAuditLog.updateMany({
      where: { id },
      data: {
        feedback,
        feedbackAt: new Date(),
        feedbackBy,
      },
    });

    // Se não encontrou no AiAuditLog, tenta no AuditLog
    if (!updatedLog.count) {
      updatedLog = await prisma.auditLog.updateMany({
        where: { id },
        data: {
          feedback,
          feedbackAt: new Date(),
          feedbackBy,
        },
      });
      if (!updatedLog.count) {
        return res.status(404).json({ error: 'Registro de log não encontrado.' });
      }
    }

    return res.json({ success: true });
  } catch (err) {
    console.error('[patchAuditLogFeedback] Erro:', err);
    res.status(500).json({ error: err.message });
  }
}
