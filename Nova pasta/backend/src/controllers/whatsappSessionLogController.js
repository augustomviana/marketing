/**
 * =============================================================================
 * backend/src/controllers/whatsappSessionLogController.js
 * -----------------------------------------------------------------------------
 * Controller REST para consulta de eventos/histórico de sessões WhatsApp.
 * =============================================================================
 * OBJETIVO:
 * - Disponibilizar endpoint seguro e paginado para retornar o histórico de eventos
 *   da sessão WhatsApp (ex: conexões, QR gerado, status, IP, erros).
 * - Viabiliza exibição no frontend (dashboard do usuário/admin).
 * - Permite auditar problemas de conexão, rastrear tentativas, troubleshooting.
 * - Não expõe dados sensíveis do client. Retorna apenas logs gerados pelo backend.
 * =============================================================================
 */

import { prisma } from '../prisma.js';

/**
 * GET /api/whatsapp-session-log/:sessionId
 * -----------------------------------------------------------------------------
 * Retorna os eventos registrados para uma sessão WhatsApp específica,
 * ordenados do mais recente para o mais antigo.
 *
 * Query params opcionais:
 *   - page: número da página (default: 1)
 *   - pageSize: itens por página (default: 20, max: 100)
 *
 * Exemplo de uso:
 *   GET /api/whatsapp-session-log/ebd1100e-...bfe16a7b?page=1&pageSize=50
 */
export async function getSessionLogs(req, res) {
  const { sessionId } = req.params;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const pageSize = Math.min(parseInt(req.query.pageSize, 10) || 20, 100); // Limite preventivo

  if (!sessionId) {
    return res.status(400).json({ error: 'sessionId obrigatório.' });
  }

  try {
    // Busca logs paginados e total para o frontend poder paginar
    const [logs, total] = await Promise.all([
      prisma.whatsappSessionLog.findMany({
        where: { whatsappSessionId: sessionId },
        orderBy: { eventTimestamp: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.whatsappSessionLog.count({
        where: { whatsappSessionId: sessionId }
      })
    ]);

    return res.json({
      sessionId,
      page,
      pageSize,
      total,
      logs
    });
  } catch (err) {
    console.error('❌ [getSessionLogs]', err);
    return res.status(500).json({ error: err.message });
  }
}

/**
 * (Opcional) GET /api/whatsapp-session-log/
 * Lista logs de TODAS as sessões (admin/monitoramento global).
 * Usar somente para telas restritas! 
 */
export async function getAllSessionLogs(req, res) {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const pageSize = Math.min(parseInt(req.query.pageSize, 10) || 20, 100);

  try {
    const [logs, total] = await Promise.all([
      prisma.whatsappSessionLog.findMany({
        orderBy: { eventTimestamp: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.whatsappSessionLog.count()
    ]);
    return res.json({
      page,
      pageSize,
      total,
      logs
    });
  } catch (err) {
    console.error('❌ [getAllSessionLogs]', err);
    return res.status(500).json({ error: err.message });
  }
}
