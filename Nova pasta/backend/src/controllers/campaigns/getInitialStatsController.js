// backend/src/controllers/campaigns/getInitialStatsController.js

/**
 * =============================================================================
 * GET /api/campaigns/:id/initial-stats
 * -----------------------------------------------------------------------------
 * Objetivo: retornar contagem de leads da campanha que:
 *  - total: todos
 *  - sent:  já receberam a mensagem inicial (initial_message_sent_at != null)
 *  - pending: ainda NÃO receberam (initial_message_sent_at == null)
 * =============================================================================
 */
import { prisma } from "../../prisma.js"; // <- Importação correta para seu padrão

export async function getInitialStatsController(req, res) {
  const campaignId = Number(req.params.id);
  if (!campaignId) return res.status(400).json({ error: "campaignId inválido" });

  try {
    // ATENÇÃO: só funciona se o campo initial_message_sent_at EXISTIR no Lead!
    const total = await prisma.lead.count({ where: { campanha_id: campaignId } });
    const sent = await prisma.lead.count({
      where: { campanha_id: campaignId, initial_message_sent_at: { not: null } },
    });
    const pending = total - sent;
    return res.json({ total, sent, pending });
  } catch (e) {
    console.error("[getInitialStatsController] erro:", e);
    return res.status(500).json({ error: "Erro ao calcular estatísticas" });
  }
}
