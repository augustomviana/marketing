/**
 * =============================================================================
 * backend/src/services/dashboardService.js
 * -----------------------------------------------------------------------------
 * Camada de serviço responsável por consolidar dados do Dashboard.
 *
 * Responsabilidade:
 * - Executar queries Prisma necessárias
 * - Agregar resultados em um único objeto
 * - Permitir evolução futura (ex: joins, caching)
 *
 * Obs:
 * - Mantém controller limpo e desacoplado.
 * - Mesma estrutura dos outros services (Campanhas, Contatos etc).
 * =============================================================================
 */

import { prisma } from '../prisma.js';

/**
 * getDashboardData
 * -----------------------------------------------------------------------------
 * Função principal do serviço. Executa as queries e devolve o payload.
 */
export async function getDashboardData() {
  // ✅ Contagem total de contatos
  const contactsCount = await prisma.contact.count();

  // ✅ Contagem de mensagens enviadas (isFromMe = true)
  const messagesSentCount = await prisma.conversationMessage.count({
    where: { isFromMe: true }
  });

  // ✅ Contagem de sessões WhatsApp ativas
  const whatsappSessionsCount = await prisma.whatsappSession.count();

  // ✅ Tenta pegar o status de qualquer sessão ativa
  const session = await prisma.whatsappSession.findFirst();

  // ✅ Novo: Mapeamento robusto do status WhatsApp para compatibilidade frontend
  const rawStatus = session?.status ?? 'INDEFINIDO';

  const statusMap = {
    CONNECTED: 'CONECTADO',
    DISCONNECTED: 'CONEXÃO PERDIDA',
    QR: 'QR CODE',
    QRCODE: 'QR CODE',
    QR_CODE: 'QR CODE',
    UNPAIRED: 'CONEXÃO PERDIDA',
    OPENING: 'CONECTANDO',
    CLOSED: 'CONEXÃO PERDIDA',
  };

  const whatsappStatus = statusMap[rawStatus.toUpperCase()] || 'DESCONHECIDO';

  // ✅ Taxa de resposta (placeholder seguro)
  // Futuro: cálculo real entre recebidas e enviadas
  const responseRate = 0;

  // ✅ Notificações reais (placeholder inicial vazio)
  // Futuro: buscar de tabela Notification
  const recentNotifications = [];

  // ✅ Estatísticas do funil de vendas (por status dos leads)
  const salesFunnelStatsRaw = await prisma.lead.groupBy({
    by: ['status'],
    _count: { status: true }
  });

  const salesFunnelStats = {
    entrada: 0,
    reconhecimento: 0,
    negociacao: 0,
    decisao: 0,
    fechamento: 0,
  };

  for (const item of salesFunnelStatsRaw) {
    const key = item.status.toLowerCase();
    if (salesFunnelStats.hasOwnProperty(key)) {
      salesFunnelStats[key] = item._count.status;
    }
  }

  // ✅ Retorno consolidado do dashboard
  return {
    contactsCount,
    messagesSentCount,
    whatsappSessionsCount,
    responseRate,
    whatsappStatus,
    recentNotifications,
    salesFunnelStats
  };
}
