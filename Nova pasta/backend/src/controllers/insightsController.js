/**
 * =============================================================================
 * ✅ backend/src/controllers/insightsController.js
 * -----------------------------------------------------------------------------
 * Controller para leitura de insights preditivos IA (multi-tenant)
 *
 * ROTAS:
 * - GET /api/insights                 → Dashboard geral de IA (cacheado via SystemConfig)
 * - GET /api/insights/intents        → Distribuição de intenções por mensagem real
 *
 * Requisitos:
 * - Modelo `whatsappMessage` com campo `intent`
 * - Suporte a multi-tenant via workspaceId
 * - Prisma configurado
 * =============================================================================
 */

import { prisma } from '../prisma.js';

/**
 * --------------------------------------------------------------------------
 * GET /api/insights
 * --------------------------------------------------------------------------
 * Painel geral de insights: carrega distribuição de intenções, sentimentos
 * e tópicos emergentes a partir do cache salvo por InsightsWorker.
 */
export async function getInsightsDashboard(req, res) {
  try {
    const workspaceId = req.workspaceId || req.user?.workspaceId || 'default';

    // Chaves únicas para multi-tenant
    const keyIntent = `IA_INTENT_DASHBOARD${workspaceId !== 'default' ? `_${workspaceId}` : ''}`;
    const keySentiment = `IA_SENTIMENT_DASHBOARD${workspaceId !== 'default' ? `_${workspaceId}` : ''}`;
    const keyTopics = `IA_TOPICS_DASHBOARD${workspaceId !== 'default' ? `_${workspaceId}` : ''}`;

    const [intentConfig, sentimentConfig, topicsConfig] = await Promise.all([
      prisma.systemConfig.findUnique({ where: { key: keyIntent } }),
      prisma.systemConfig.findUnique({ where: { key: keySentiment } }),
      prisma.systemConfig.findUnique({ where: { key: keyTopics } }),
    ]);

    return res.json({
      success: true,
      workspaceId,
      intents: intentConfig ? JSON.parse(intentConfig.value) : [],
      sentiments: sentimentConfig ? JSON.parse(sentimentConfig.value) : [],
      topics: topicsConfig ? JSON.parse(topicsConfig.value) : [],
    });
  } catch (err) {
    console.error('❌ [getInsightsDashboard]', err);
    return res.status(500).json({ error: err.message });
  }
}

/**
 * --------------------------------------------------------------------------
 * ✅ GET /api/insights/intents
 * --------------------------------------------------------------------------
 * Retorna a distribuição real de intenções por mensagem no banco
 * - Consulta em tempo real a tabela `whatsappMessage`
 * - Filtra por workspaceId quando disponível
 */
export async function getIntentDistribution(req, res) {
  try {
    const workspaceId = req.workspaceId || req.user?.workspaceId || null;

    const result = await prisma.whatsappMessage.groupBy({
      by: ['intent'],
      _count: { intent: true },
      where: {
        intent: { not: null },
        ...(workspaceId && { workspaceId }),
      },
    });

    const formatted = result.map(r => ({
      intent: r.intent,
      total: r._count.intent,
    }));

    return res.json(formatted);
  } catch (error) {
    console.error("❌ [getIntentDistribution]", error);
    return res.status(500).json({ error: "Erro ao buscar dados de intenção." });
  }
}
