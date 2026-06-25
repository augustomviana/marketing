/**
 * =============================================================================
 * backend/src/routes/insightsRoutes.js
 * -----------------------------------------------------------------------------
 * Rotas para insights preditivos e dashboards de IA
 * =============================================================================
 */

import express from 'express';
import { authenticate } from '../middlewares/authMiddleware.js';
import { tenantResolver } from '../middlewares/tenantResolver.js';
import { getInsightsDashboard } from '../controllers/insightsController.js';

// ✅ NOVO: Middleware que garante que exista uma configuração AiConfig válida para o workspace atual
import { ensureAiConfigExists } from '../middlewares/ensureAiConfigExists.js';

const router = express.Router();

/**
 * GET /api/insights
 * -----------------------------------------------------------------------------
 * Retorna métricas agregadas para dashboards IA (intenções, sentimentos, etc.)
 * Protegido: requer autenticação JWT e multi-tenant
 * ✅ NOVO: Middleware ensureAiConfigExists garante que o dashboard não quebre
 */
router.get(
  '/',
  authenticate,
  tenantResolver,
  ensureAiConfigExists, // ✅ NOVO: se não houver config, cria uma com valores padrão
  getInsightsDashboard
);

export default router;
