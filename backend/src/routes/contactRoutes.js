/**
 * =============================================================================
 * ✅ backend/src/routes/contactRoutes.js
 * -----------------------------------------------------------------------------
 * Rotas REST do módulo de Contatos.
 * - Suporta CRUD completo, importação/exportação, edição em massa, bloqueio,
 *   sincronização via WhatsApp e filtros avançados.
 * - Todas as rotas são protegidas por autenticação JWT (middleware).
 * =============================================================================
 */

import express from "express";
import {
  getContacts,
  createOrUpdateContact,
  deleteContact,
  blockContact,
  importContacts,
  exportContacts,
  bulkUpdateContactsController,
  syncContactsFromWhatsapp, // NOVO ENDPOINT: Sincronizar contatos via WhatsApp
  assignResponsibleToContactController,
} from "../controllers/contactController.js";
import { authenticate } from "../middlewares/authMiddleware.js";


const router = express.Router();

// Todas as rotas deste módulo exigem autenticação JWT.
router.use(authenticate);

/**
 * GET /api/contacts
 * Lista contatos do usuário (filtros e paginação).
 */
router.get("/", getContacts);

/**
 * POST /api/contacts
 * Cria ou atualiza contato individual.
 */
router.post("/", createOrUpdateContact);

/**
 * PUT /api/contacts/:id
 * Edição individual (obrigatório p/ frontend funcionar).
 */
router.put("/:id", createOrUpdateContact);

/**
 * POST /api/contacts/:contactId/assign-responsible
 * Delegar responsável e materializar/atualizar Lead "Espontânea".
 */
router.post("/:contactId/assign-responsible", assignResponsibleToContactController);


/**
 * DELETE /api/contacts/:contactId
 * Exclui (soft delete) um contato individual.
 */
router.delete("/:contactId", deleteContact);

/**
 * PATCH /api/contacts/:contactId/block
 * Bloqueia/desbloqueia contato.
 */
router.patch("/:contactId/block", blockContact);

/**
 * POST /api/contacts/import
 * Importação em massa de contatos (CSV/JSON).
 */
router.post("/import", importContacts);

/**
 * GET /api/contacts/export
 * Exportação de contatos (CSV/JSON).
 */
router.get("/export", exportContacts);

/**
 * PATCH /api/contacts/bulk-update
 * Edição em massa de contatos (tags, bloqueio etc).
 */
router.patch("/bulk-update", bulkUpdateContactsController);

/**
 * POST /api/contacts/sync-whatsapp
 * =============================================================================
 * ✅ NOVO: Sincroniza contatos do WhatsApp para a base local (REST API).
 * Body: { sessionId }
 * - Requer autenticação.
 * - Busca contatos ativos na sessão WhatsApp e sincroniza no banco para o user.
 * - Retorna estatísticas da operação (total, novos, atualizados, erros).
 * =============================================================================
 */
router.post("/sync-whatsapp", syncContactsFromWhatsapp);

export default router;
