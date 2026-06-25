/**
 * =============================================================================
 * backend/src/routes/aiConfigRoutes.js
 * -----------------------------------------------------------------------------
 * Rotas REST para configuração de provedores IA (Gemini, OpenAI, etc)
 * - Seguro para multi-tenant
 * - PATCH atualiza configuração do workspace
 * =============================================================================
 */

import express from 'express';
import { authenticate } from '../middlewares/authMiddleware.js';
import { tenantResolver } from '../middlewares/tenantResolver.js';
import { getAiConfig, patchAiConfig } from '../controllers/aiConfigController.js';

// ✅ NOVO: Middleware para garantir que exista um registro de AiConfig
import { ensureAiConfigExists } from '../middlewares/ensureAiConfigExists.js';

const router = express.Router();

/**
 * GET /api/ai-config
 * -----------------------------------------------------------------------------
 * Recupera config ativa do workspace atual (multi-tenant)
 */
router.get(
  '/',
  authenticate,
  tenantResolver,
  ensureAiConfigExists, // ✅ NOVO: Cria registro se não existir
  getAiConfig
);

/**
 * PATCH /api/ai-config
 * -----------------------------------------------------------------------------
 * Atualiza configuração IA do workspace (provider, apiKey, options, enabled)
 * Body: { provider, apiKey, options, enabled }
 */
router.patch(
  '/',
  authenticate,
  tenantResolver,
  ensureAiConfigExists, // ✅ NOVO: Garante existência antes de atualizar
  patchAiConfig
);

export default router;
