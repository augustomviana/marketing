/**
 * =============================================================================
 * backend/src/controllers/auditLogController.js
 * -----------------------------------------------------------------------------
 * Controller para consulta de logs de auditoria (IA, decisões automatizadas, etc).
 * - Seguro para multi-tenant
 * - Paginação e filtros simples
 * =============================================================================
 */

import { prisma } from '../prisma.js';

/**
 * GET /api/audit-log
 * Query params:
 *   - page: número da página (opcional, default: 1)
 *   - pageSize: itens por página (opcional, default: 20)
 *   - action: filtra por tipo de ação (opcional)
 *   - entity: filtra por entidade (opcional)
 */
export async function getAuditLogs(req, res) {
  try {
    const workspaceId = req.workspaceId || req.user?.workspaceId || 'default';
    const page = parseInt(req.query.page, 10) || 1;
    const pageSize = parseInt(req.query.pageSize, 10) || 20;
    const action = req.query.action;
    const entity = req.query.entity;

    // Monta filtro seguro para workspace (IA)
    const where = {
      ...(workspaceId !== 'default' && { workspaceId }),
      ...(action && { action }),
      ...(entity && { entity }),
    };

    // Busca logs paginados
    const [logs, total] = await Promise.all([
      prisma.aiAuditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.aiAuditLog.count({ where }),
    ]);

    return res.json({
      success: true,
      page,
      pageSize,
      total,
      logs,
    });
  } catch (err) {
    console.error('❌ [getAuditLogs]', err);
    return res.status(500).json({ error: err.message });
  }
}
/**
 * PATCH /api/audit-log/:id/feedback
 * Recebe feedback de operador sobre decisão da IA (aceito/recusado).
 * Espera um body { feedback: 'ACEITO' | 'RECUSADO', comentario?: string }
 */
export async function patchAuditLogFeedback(req, res) {
  try {
    const { id } = req.params;
    const { feedback, comentario } = req.body;
    const workspaceId = req.workspaceId || req.user?.workspaceId || 'default';

    // Validação básica
    if (!['ACEITO', 'RECUSADO'].includes(feedback)) {
      return res.status(400).json({ error: 'Feedback inválido. Use ACEITO ou RECUSADO.' });
    }

    // Atualiza o log no banco
    const updated = await prisma.aiAuditLog.updateMany({
      where: {
        id,
        ...(workspaceId !== 'default' && { workspaceId }),
      },
      data: {
        feedback,
        feedbackComentario: comentario || null,
        feedbackAt: new Date(),
        feedbackUserId: req.user?.id || null,
      },
    });

    if (updated.count === 0) {
      return res.status(404).json({ error: 'Log não encontrado ou sem permissão.' });
    }

    return res.json({ success: true, id, feedback });
  } catch (err) {
    console.error('❌ [patchAuditLogFeedback]', err);
    return res.status(500).json({ error: err.message });
  }
}
