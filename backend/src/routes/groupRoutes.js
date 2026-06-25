/**
 * =============================================================================
 * ✅ backend/src/routes/groupRoutes.js – Rotas REST do Módulo Grupos (Backend)
 * -----------------------------------------------------------------------------
 * Objetivo:
 *   - Registrar todos os endpoints REST relacionados à gestão de grupos.
 *   - Proteger todas as rotas com autenticação JWT.
 *   - Manter padrão limpo, seguro, escalável e auditável.
 *
 * Funcionalidades incluídas:
 *   - CRUD completo (listar, criar/atualizar, editar, excluir).
 *   - Importação/exportação em massa (CSV/JSON).
 *   - Edição em massa (bulk).
 *   - Sincronização em tempo real dos grupos via WhatsApp.
 *   - Exportação de contatos de grupo em CSV.
 * =============================================================================
 */

import express from "express";
import {
  getGroups,
  createOrUpdateGroup,
  deleteGroup,
  importGroups,
  exportGroups,
  bulkUpdateGroupsController,
  syncGroupsFromWhatsapp,
  exportContacts,
} from "../controllers/groupController.js";
import { authenticate } from "../middlewares/authMiddleware.js";

const router = express.Router();

// Aplica autenticação JWT obrigatória em todas as rotas abaixo
router.use(authenticate);

/**
 * GET /api/groups
 * Lista todos os grupos do usuário autenticado, com filtros e paginação.
 */
router.get("/", getGroups);

/**
 * POST /api/groups
 * Cria ou atualiza (upsert) um grupo individual vinculado à sessão WhatsApp ativa.
 */
router.post("/", createOrUpdateGroup);

/**
 * PUT /api/groups/:id
 * Edita dados de um grupo individual pelo ID.
 * Mantém unicidade name + sessionId.
 */
router.put("/:id", createOrUpdateGroup);

/**
 * DELETE /api/groups/:groupId
 * Exclui (soft delete) um grupo pelo ID.
 */
router.delete("/:groupId", deleteGroup);

/**
 * POST /api/groups/import
 * Importação em massa de grupos via CSV ou JSON.
 * Deduplica e audita todas as operações.
 */
router.post("/import", importGroups);

/**
 * GET /api/groups/export
 * Exporta todos os grupos (CSV/JSON), pronto para download.
 */
router.get("/export", exportGroups);

/**
 * PATCH /api/groups/bulk-update
 * Edição em massa de grupos (exemplo: status, tags, etc).
 */
router.patch("/bulk-update", bulkUpdateGroupsController);

/**
 * POST /api/groups/sync-whatsapp
 * Dispara a sincronização dos grupos diretamente do WhatsApp para o banco.
 * Inicia scraping, leitura de API oficial ou evento de atualização dos grupos.
 */
router.post("/sync-whatsapp", syncGroupsFromWhatsapp);

/**
 * GET /api/groups/:groupId/contacts/export
 * Exporta contatos de um grupo específico em formato CSV.
 */
router.get("/:groupId/contacts/export", exportContacts);

export default router;
