/**
 * =============================================================================
 * backend/src/routes/conversationAiRoutes.js
 * -----------------------------------------------------------------------------
 * Rotas para recursos avançados/IA no domínio Conversas
 * (RAG, geração de resposta IA, busca semântica etc.)
 * =============================================================================
 */

import express from 'express';
import { tenantResolver } from '../middlewares/tenantResolver.js';
import { authenticate } from '../middlewares/authMiddleware.js';
import {
  handleAIResponseForConversation,
  handleSearchConversationContext
} from '../controllers/conversationAiController.js';

const router = express.Router();

/**
 * POST /api/conversations/:id/ai-response
 * -----------------------------------------------------------------------------
 * Gera uma resposta IA para uma conversa específica.
 * - Protegido por autenticação e multi-tenant seguro
 */
router.post(
  '/:id/ai-response',
  authenticateJWT,
  tenantResolver,
  handleAIResponseForConversation
);

/**
 * GET /api/conversations/:id/search
 * -----------------------------------------------------------------------------
 * Pesquisa contexto, histórico ou knowledge base RAG da conversa.
 */
router.get(
  '/:id/search',
  authenticateJWT,
  tenantResolver,
  handleSearchConversationContext
);

export default router;
