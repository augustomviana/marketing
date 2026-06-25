// backend/src/routes/campaignRoutes.js

/**
 * ============================================================================
 * Rotas do módulo Campanhas (prefixadas por /api/campaigns no server.js)
 * ----------------------------------------------------------------------------
 * Inclui:
 * - CRUD básico de campanhas (criar, listar, atualizar, excluir).
 * - Criação de lead via webhook/API.
 * - Listagem de leads de uma campanha (paginada) e no formato Kanban.
 * - Atualização de status do lead (drag-and-drop no Kanban).
 * - Kanban geral (todas campanhas) com filtros.
 * - Disparo em massa e reenvio de mensagens com rate limit.
 * - Opt-out (inativar/reativar) de lead.
 * - Logs de auditoria.
 * - Campos personalizados por campanha (CRUD).
 * - Estatísticas e disparo do “primeiro contato”.
 * - Delegação de responsável da campanha.
 *
 * Todas as rotas exigem autenticação via JWT (middleware `authenticate`).
 * OBS: NÃO repetir o prefixo /api/campaigns dentro das rotas, pois o router
 * é montado com esse prefixo no server principal.
 * ============================================================================
 */

import express from 'express';
import { authenticate } from '../middlewares/authMiddleware.js';
import { rateLimitCampaign } from '../middlewares/rateLimitCampaign.js';

// Controllers principais do módulo
import {
  // Campanhas
  createCampaign,
  listarCampanhas,
  atualizarCampanha,
  excluirCampanha,
  delegateCampaign,

  // Leads / Kanban
  novoLeadWebhook,
  listarLeadsPorCampanha,      // GET /:id/kanban  (kanban por campanha)
  listarLeadsKanbanGeral,      // GET /kanban-geral
  atualizarStatusLead,         // PATCH /leads/:id/status

  // 👇 Necessários para a página /campaigns/:id/leads
  listCampaignLeads,           // GET /:id/leads   (lista paginada)
  deleteLead,                  // DELETE /leads/:leadId

  // Envio em massa
  sendMassMessage,             // POST /:id/send-mass
  resendFailedMessages,        // POST /:id/resend-failed
  listFailedMessages,          // GET  /:id/failed-messages

  // Opt-out / auditoria
  updateLeadOptOut,            // PATCH /leads/:leadId/opt-out
  listCampaignLogs,            // GET /logs

  // Campos personalizados
  criarCampoPersonalizado,     // POST   /:campaignId/fields
  listarCamposPersonalizados,  // GET    /:campaignId/fields
  atualizarCampoPersonalizado, // PATCH  /fields/:fieldId
  excluirCampoPersonalizado,   // DELETE /fields/:fieldId

  // Enriquecimento IA
  enrichCampaignFieldsController,

  // Importações
  importGmapLeadsToCampaign,   // POST /:id/import-gmap-leads
} from '../controllers/campaignController.js';

// Fluxos “primeiro contato”
import { getInitialStatsController } from '../controllers/campaigns/getInitialStatsController.js';
import { sendInitialBulkController } from '../controllers/campaigns/sendInitialBulkController.js';

const router = express.Router();

/* ============================================================================
 * Campanhas (CRUD básico)
 * ========================================================================== */

/**
 * POST /api/campaigns
 * Body: { name }
 * Responde: { success: true, campaign }
 */
router.post('/', authenticate, createCampaign);

/**
 * GET /api/campaigns
 * Responde: { campaigns: [...] } ou [ ... ] (depende do controller)
 */
router.get('/', authenticate, listarCampanhas);

/**
 * PATCH /api/campaigns/:id
 * Body: { name }
 */
router.patch('/:id', authenticate, atualizarCampanha);

/**
 * DELETE /api/campaigns/:id
 */
router.delete('/:id', authenticate, excluirCampanha);

/**
 * PATCH /api/campaigns/:id/delegate
 * Body: { ownerId }
 * Delegação de responsável pela campanha.
 */
router.patch('/:id/delegate', authenticate, delegateCampaign);

/* ============================================================================
 * Leads (lista paginada + kanban + status)
 * ========================================================================== */

/**
 * POST /api/campaigns/novo-lead
 * Body: { nome, whatsapp, campanha, campos_personalizados? }
 */
router.post('/novo-lead', authenticate, novoLeadWebhook);

/**
 * GET /api/campaigns/:id/leads
 * Lista paginada para a página “Leads da Campanha”.
 * Query: ?page=&pageSize=&search=&status=
 * Responde: { success, items, total, page, pageSize }
 */
router.get('/:id/leads', authenticate, listCampaignLeads);

/**
 * GET /api/campaigns/:id/kanban
 * Retorna estrutura kanban da campanha.
 */
router.get('/:id/kanban', authenticate, listarLeadsPorCampanha);

/**
 * PATCH /api/campaigns/leads/:id/status
 * Body: { status }
 * Atualiza status de um lead (drag-and-drop no kanban).
 */
router.patch('/leads/:id/status', authenticate, atualizarStatusLead);

/**
 * PATCH /api/campaigns/leads/:leadId/opt-out
 * Body: { opt_out: boolean }
 * Inativa/Reativa um lead (opt-out manual).
 */
router.patch('/leads/:leadId/opt-out', authenticate, updateLeadOptOut);

/**
 * DELETE /api/campaigns/leads/:leadId
 * Exclui DEFINITIVAMENTE um lead.
 */
router.delete('/leads/:leadId', authenticate, deleteLead);

/* ============================================================================
 * Kanban geral (todas as campanhas)
 * ========================================================================== */

/**
 * GET /api/campaigns/kanban-geral
 * Query: campanha?, nome?, status?, page?, pageSize?, campos_personalizados[...]
 */
router.get('/kanban-geral', authenticate, listarLeadsKanbanGeral);

/* ============================================================================
 * Envio em massa / falhas
 * ========================================================================== */

/**
 * POST /api/campaigns/:id/send-mass
 * Body: { mensagem, status?, ...filtros }
 * Protegido por rate limit (ex.: 2000/h).
 */
router.post(
  '/:id/send-mass',
  authenticate,
  rateLimitCampaign('send-mass', { window: 3600, max: 2000 }),
  sendMassMessage
);

/**
 * POST /api/campaigns/:id/resend-failed
 * Body: { messageIds?: number[] }
 * Reenvio manual de falhas (rate limit ex.: 500/h).
 */
router.post(
  '/:id/resend-failed',
  authenticate,
  rateLimitCampaign('resend-failed', { window: 3600, max: 500 }),
  resendFailedMessages
);

/**
 * GET /api/campaigns/:id/failed-messages
 * Lista mensagens com erro para reenvio manual.
 */
router.get('/:id/failed-messages', authenticate, listFailedMessages);

/* ============================================================================
 * Logs de auditoria
 * ========================================================================== */

/**
 * GET /api/campaigns/logs
 * Query: campaignId?, page?, pageSize?
 */
router.get('/logs', authenticate, listCampaignLogs);

/* ============================================================================
 * Campos Personalizados por Campanha (CRUD)
 * ========================================================================== */

/**
 * POST /api/campaigns/:campaignId/fields
 * Body: { label, type, options?, required?, order? }
 */
router.post('/:campaignId/fields', authenticate, criarCampoPersonalizado);

/**
 * GET /api/campaigns/:campaignId/fields
 */
router.get('/:campaignId/fields', authenticate, listarCamposPersonalizados);

/**
 * PATCH /api/campaigns/fields/:fieldId
 * Body: campos parciais para atualização
 */
router.patch('/fields/:fieldId', authenticate, atualizarCampoPersonalizado);

/**
 * DELETE /api/campaigns/fields/:fieldId
 */
router.delete('/fields/:fieldId', authenticate, excluirCampoPersonalizado);

/* ============================================================================
 * Importações / IA / Fluxos auxiliares
 * ========================================================================== */

/**
 * POST /api/campaigns/:id/import-gmap-leads
 * Body: { leads: [...] }
 * Importa leads obtidos pelo GoogleMapsExtractor para a campanha.
 */
router.post('/:id/import-gmap-leads', authenticate, importGmapLeadsToCampaign);

/**
 * POST /api/campaigns/enrich
 * Body: { nome, description, benefits }
 * Enriquecimento dos campos de campanha via IA.
 */
router.post('/enrich', authenticate, enrichCampaignFieldsController);

/**
 * GET /api/campaigns/:id/initial-stats
 * Estatísticas do “primeiro contato” (pendentes/enviados, etc.).
 */
router.get('/:id/initial-stats', authenticate, getInitialStatsController);

/**
 * POST /api/campaigns/:id/send-initial-bulk
 * Body opcional: { limit?, batchSize?, dryRun? }
 * Disparo em massa do “primeiro contato” somente para pendentes.
 */
router.post('/:id/send-initial-bulk', authenticate, sendInitialBulkController);

export default router;
