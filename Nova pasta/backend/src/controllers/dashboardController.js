/**
 * =============================================================================
 * backend/src/controllers/dashboardController.js
 * -----------------------------------------------------------------------------
 * Controller responsável por receber requisições HTTP do Dashboard
 * e delegar a lógica de agregação para o Service correspondente.
 *
 * Inclui:
 * - GET /api/dashboard
 *
 * Vantagens:
 * - Controller fino e desacoplado
 * - Toda lógica de agregação centralizada no Service
 * - Facilita manutenção e testes unitários
 * =============================================================================
 */

import { getDashboardData } from '../services/dashboardService.js';

/**
 * GET /api/dashboard
 * -----------------------------------------------------------------------------
 * Retorna dados agregados para o Dashboard em formato JSON único.
 *
 * Exemplo de resposta:
 * {
 *   "contactsCount": 43131,
 *   "messagesSentCount": 112230,
 *   "whatsappSessionsCount": 2,
 *   "responseRate": 94,
 *   "whatsappStatus": "Desconectado",
 *   "recentNotifications": [ ... ]
 * }
 *
 * Obs:
 * - A lógica de agregação está completamente isolada no Service.
 * - Fica fácil evoluir para cálculos reais ou cache sem mudar este controller.
 */
export async function getDashboardStats(req, res) {
  try {
    // ✅ Chamada ao Service centralizado
    const data = await getDashboardData();

    // ✅ Resposta consolidada para o frontend
    return res.json(data);
  } catch (error) {
    console.error('❌ Erro no getDashboardStats:', error);
    res.status(500).json({
      error: 'Erro ao obter estatísticas do dashboard.',
      details: error.message,
      stack: error.stack
    });
  }
}
