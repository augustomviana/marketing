/**
 * backend/src/controllers/gmapQuotaController.js
 * ----------------------------------------------------------------
 * Controller responsável por consultar as quotas e limites de uso
 * para o módulo GMap Extractor.
 * 
 * Endpoint:
 * - GET /api/gmap-extractions/quota
 * 
 * Funcionalidades:
 * - Conta quantas extrações simultâneas ativas o usuário possui.
 * - Conta quantos leads foram extraídos no dia atual.
 * - Retorna limites máximos configurados para uso.
 * - Informa se o usuário está bloqueado para criar novas extrações.
 * - Fornece motivo do bloqueio para feedback no frontend.
 * 
 * Segurança:
 * - Requer autenticação via JWT.
 * - Retorna erro 401 se usuário não autenticado.
 * 
 * Observação:
 * - Limites são definidos internamente (podem ser parametrizados).
 */

import { prisma } from '../prisma.js'; // Ajustar caminho conforme necessário

export async function getGMapExtractionQuota(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Usuário não autenticado.' });
    }

    // Configuração dos limites de uso - alterar conforme política do sistema
    const MAX_EXTRACTIONS_ATIVAS = 3;
    const MAX_LEADS_DIA = 2000;

    // Conta extrações simultâneas ativas do usuário, ignorando as canceladas
    const activeExtractions = await prisma.gMapExtraction.count({
      where: {
        userId,
        status: { in: ['PENDING', 'RUNNING'] },
        cancelled: false,
      },
    });

    // Conta leads extraídos pelo usuário no dia corrente (desde 00:00h)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const leadsToday = await prisma.gMapLead.count({
      where: {
        extraction: { userId },
        createdAt: { gte: today },
      },
    });

    // Verifica se o usuário está bloqueado para novas extrações,
    // e fornece motivo para o frontend mostrar feedback adequado.
    let isBlocked = false;
    let blockReason = null;

    if (activeExtractions >= MAX_EXTRACTIONS_ATIVAS) {
      isBlocked = true;
      blockReason = `Limite de ${MAX_EXTRACTIONS_ATIVAS} extrações simultâneas atingido.`;
    } else if (leadsToday >= MAX_LEADS_DIA) {
      isBlocked = true;
      blockReason = `Limite de ${MAX_LEADS_DIA} leads extraídos hoje atingido.`;
    }

    // Retorna dados resumidos para consumo frontend
    return res.status(200).json({
      activeExtractions,
      maxExtractions: MAX_EXTRACTIONS_ATIVAS,
      leadsToday,
      maxLeadsPerDay: MAX_LEADS_DIA,
      isBlocked,
      blockReason,
    });

  } catch (error) {
    console.error('Erro ao consultar quotas do GMap Extractor:', error);
    return res.status(500).json({ error: 'Erro interno ao consultar quotas.' });
  }
}
