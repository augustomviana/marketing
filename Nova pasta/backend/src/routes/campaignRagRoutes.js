// backend/src/routes/campaignRagRoutes.js

/**
 * =============================================================================
 * ✅ Rotas de RAG específicas por Campanha
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Expor endpoints REST para consultar o status da vetorização RAG por campanha.
 * - Permitir reprocessamento (reindexação) forçada de arquivos vinculados à campanha.
 * - Endpoints seguros e multi-tenant (validados por workspaceId).
 *
 * Endpoints expostos:
 * - GET    /api/campaigns/:id/rag-status       → Status da indexação RAG
 * - POST   /api/campaigns/:id/rag-reindex      → Reindexar todos os arquivos da campanha
 *
 * Observação:
 * - Os controladores utilizados já realizam validações de RBAC e workspaceId.
 * - Pode ser estendido futuramente com mais rotas relacionadas a RAG por campanha.
 * =============================================================================
 */

import express from 'express';
import { authenticate } from '../middlewares/authMiddleware.js';
import { tenantResolver } from '../middlewares/tenantResolver.js';

import {
  getCampaignRagStatus,
  reindexCampaignKnowledge,
} from '../controllers/ragKnowledgeController.js';

const router = express.Router({ mergeParams: true });

// Log de debug: cada requisição nessas rotas
router.use((req, res, next) => {
  console.log(`[CampaignRagRoutes] ${req.method} ${req.originalUrl} | params:`, req.params, '| user:', req.user?.id);
  next();
});


// ✅ Consulta status da indexação RAG da campanha
router.get('/:id/rag-status', authenticate, tenantResolver, getCampaignRagStatus);

// ✅ Força reindexação dos documentos RAG da campanha
router.post('/:id/rag-reindex', authenticate, tenantResolver, reindexCampaignKnowledge);

export default router;
