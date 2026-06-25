// backend/src/controllers/campaigns/sendInitialBulkController.js

/**
 * =============================================================================
 * POST /api/campaigns/:id/send-initial-bulk
 * Body (opcional): { limit?: number, batchSize?: number, dryRun?: boolean }
 * -----------------------------------------------------------------------------
 * Objetivo:
 *  - Enfileirar, em lotes, SOMENTE os leads pendentes da campanha:
 *    * initial_message_sent_at IS NULL
 *    * opt_out = false
 *  - Idempotência via jobId: `init:<campaignId>:<leadId>`
 *  - Se dryRun = true => apenas conta elegíveis, sem enfileirar.
 *  - Emite progresso inicial via socket (se io disponível).
 * =============================================================================
 */

import { prisma } from "../../prisma.js"; // Corrigido para seu padrão JS
import { initialQueue } from "../../queues/initialQueue.js"; // Corrigido para seu padrão JS

/**
 * Divide um array em chunks/lotes de tamanho 'size'
 * @param {Array} arr 
 * @param {number} size 
 * @returns {Array[]} Array de chunks
 */
function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export async function sendInitialBulkController(req, res) {
  const campaignId = Number(req.params.id);
  if (!campaignId) return res.status(400).json({ error: "campaignId inválido" });

  const { limit = 1000, batchSize = 100, dryRun = false } = req.body || {};
  try {
    // 1) Busca SOMENTE pendentes (sem opt-out)
    const leads = await prisma.lead.findMany({
      where: {
        campanha_id: campaignId,
        opt_out: false,
        initial_message_sent_at: null,
      },
      select: { id: true },
      take: Number(limit),
    });

    if (dryRun) {
      return res.json({ totalEligible: leads.length, enqueued: 0 });
    }

    // 2) Enfileira em lotes – idempotente por jobId
    let enqueued = 0;
    for (const part of chunk(leads, Number(batchSize))) {
      await Promise.all(
        part.map((l) =>
          initialQueue.add(
            "send-initial-message",
            { campaignId, leadId: l.id },
            { jobId: `init:${campaignId}:${l.id}`, removeOnComplete: true }
          )
        )
      );
      enqueued += part.length;
    }

    // 3) Emite progresso inicial via socket (se disponível)
    try {
      const io = req.io || req.app?.get?.("io");
      io?.emit?.("send-mass-progress", {
        campaignId,
        current: 0,
        total: enqueued,
        type: "initial-bulk",
        finished: enqueued === 0,
      });
    } catch (_) {
      // no-op
    }

    return res.json({ totalEligible: leads.length, enqueued });
  } catch (e) {
    console.error("[sendInitialBulkController] erro:", e);
    return res.status(500).json({ error: "Erro ao enfileirar disparo em massa" });
  }
}
