/**
 * =============================================================================
 * ✅ backend/src/controllers/contactController.js
 * -----------------------------------------------------------------------------
 * Controller REST para gerenciamento de contatos do workspace.
 * - CRUD completo de contatos (listagem, criação, edição, exclusão).
 * - Importação/exportação em massa, bloqueio, edição em massa.
 * - Integração e sincronização automática com contatos do WhatsApp.
 * - Mantém log/auditoria para todas as operações sensíveis (conformidade LGPD/auditoria interna).
 * - Agora, a listagem e toda operação é por workspaceId (multiusuário real).
 * =============================================================================
 */

import {
  listWorkspaceContacts,
  addOrUpdateUserContact,
  deleteUserContact,
  importUserContacts,
  exportUserContacts,
  bulkUpdateContacts,
  blockOrUnblockContact,
  assignResponsibleToContactService,
} from "../services/contactService.js";
import { logAudit } from "../services/auditService.js";
import { validateContactData, validateImportData } from "../utils/validationUtils.js";
import { syncWhatsappContacts } from "../services/contactSyncService.js";

/**
 * Cria ou atualiza um contato individual.
 * Recebe todos os campos via body (valida userId/sessionId/workspaceId do contexto).
 * Obs: criação/edição permanece individual (proprietário é o userId autenticado).
 */
export async function createOrUpdateContact(req, res) {
  try {
    const userId = req.user.id;
    const workspaceId = req.user.workspaceId;
    const contactData = req.body;

    if (!workspaceId) {
      return res.status(400).json({ error: "workspaceId não identificado para o usuário." });
    }

    if (!contactData || typeof contactData !== "object") {
      return res.status(400).json({ error: "Dados do contato ausentes ou inválidos no corpo da requisição." });
    }

    // Validação robusta dos dados do contato
    const validation = validateContactData(contactData);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    // Agora exige os 3 argumentos
    const contact = await addOrUpdateUserContact(userId, workspaceId, contactData);

    // Delegação opcional do responsável (materializa/atualiza Lead “Espontâneo”)
let delegation = null;
if (contactData.responsibleId) {
  try {
    delegation = await assignResponsibleToContactService({
      userId,
      contactId: contact.id,
      responsibleId: contactData.responsibleId,
    });
  } catch (e) {
    console.error("❌ Falha ao delegar responsável para contato:", e);
    // Mantemos a criação/edição do contato como sucesso mesmo se a delegação falhar.
  }
}


    await logAudit({
      userId,
      action: contactData.id ? "update" : "create",
      entity: "Contact",
      entityId: contact.id,
      payload: contactData,
    });

    res.status(200).json({
      success: true,
      data: contact,
      delegation,
    });
  } catch (error) {
    console.error("❌ Erro ao criar/atualizar contato:", error);
    res.status(500).json({
      error: "Erro interno do servidor",
      details: error.message,
    });
  }
}

/**
 * Lista todos os contatos do workspace com filtros avançados e paginação.
 * Requer sessionId na query para garantir isolamento multi-sessão.
 * Agora retorna contatos do workspace inteiro, não só do usuário.
 */
export async function getContacts(req, res) {
  try {
    const workspaceId = req.user.workspaceId;

    if (!workspaceId) {
      return res.status(400).json({ error: "workspaceId não identificado para o usuário." });
    }

    const {
      name,
      phoneNumber,
      groupId,
      tag,
      blocked,
      createdFrom,
      createdTo,
      page = 1,
      pageSize = 50,
      sessionId
    } = req.query;

    if (!sessionId) {
      return res.status(400).json({ error: "sessionId é obrigatório na query." });
    }

    const filters = {
      sessionId,
      name,
      phoneNumber,
      groupId,
      tag,
      blocked: blocked === "true" ? true : blocked === "false" ? false : undefined,
      createdFrom,
      createdTo,
      page: parseInt(page, 10),
      pageSize: parseInt(pageSize, 10),
    };

    const result = await listWorkspaceContacts(workspaceId, filters);

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("❌ Erro ao buscar contatos:", error);
    res.status(500).json({
      error: "Erro interno do servidor",
      details: error.message,
    });
  }
}

/**
 * Exclui (soft delete) um contato individual.
 */
export async function deleteContact(req, res) {
  try {
    const userId = req.user.id;
    const workspaceId = req.user.workspaceId;
    const { contactId } = req.params;

    if (!workspaceId) {
      return res.status(400).json({ error: "workspaceId não identificado para o usuário." });
    }
    if (!contactId) {
      return res.status(400).json({ error: "contactId é obrigatório" });
    }

    await deleteUserContact(userId, workspaceId, contactId);

    await logAudit({
      userId,
      action: "delete",
      entity: "Contact",
      entityId: contactId,
      payload: null,
    });

    res.status(200).json({
      success: true,
      message: "Contato excluído com sucesso",
    });
  } catch (error) {
    console.error("❌ Erro ao excluir contato:", error);
    res.status(500).json({
      error: "Erro interno do servidor",
      details: error.message,
    });
  }
}

/**
 * Bloqueia ou desbloqueia um contato.
 */
export async function blockContact(req, res) {
  try {
    const userId = req.user.id;
    const workspaceId = req.user.workspaceId;
    const { contactId } = req.params;
    const { blocked } = req.body;

    if (!workspaceId) {
      return res.status(400).json({ error: "workspaceId não identificado para o usuário." });
    }
    if (!contactId || typeof blocked !== "boolean") {
      return res.status(400).json({ error: "Parâmetros obrigatórios: contactId e blocked (boolean)" });
    }

    const contact = await blockOrUnblockContact(userId, workspaceId, contactId, blocked);

    await logAudit({
      userId,
      action: blocked ? "block" : "unblock",
      entity: "Contact",
      entityId: contactId,
      payload: { blocked },
    });

    res.status(200).json({
      success: true,
      message: blocked ? "Contato bloqueado" : "Contato desbloqueado",
      data: contact,      
    });
  } catch (error) {
    console.error("❌ Erro ao bloquear/desbloquear contato:", error);
    res.status(500).json({
      error: "Erro interno do servidor",
      details: error.message,
    });
  }
}

/**
 * Importação em massa de contatos (CSV/JSON).
 * Deduplica, valida e audita.
 * Cada contato continua atrelado ao userId e workspaceId do importador.
 */
export async function importContacts(req, res) {
  try {
    const userId = req.user.id;
    const workspaceId = req.user.workspaceId;
    const contactsRaw = req.body.contacts;

    if (!workspaceId) {
      return res.status(400).json({ error: "workspaceId não identificado para o usuário." });
    }
    if (!Array.isArray(contactsRaw) || contactsRaw.length === 0) {
      return res.status(400).json({ error: "Nenhum contato enviado para importação." });
    }

    const validation = validateImportData(contactsRaw);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const result = await importUserContacts(userId, workspaceId, contactsRaw);

    await logAudit({
      userId,
      action: "import",
      entity: "Contact",
      entityId: null,
      payload: { result },
    });

    res.status(201).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("❌ Erro ao importar contatos:", error);
    res.status(500).json({
      error: "Erro interno do servidor",
      details: error.message,
    });
  }
}

/**
 * Exportação de contatos (CSV/JSON).
 * Permite filtros e multi-sessão.
 */
export async function exportContacts(req, res) {
  try {
    const workspaceId = req.user.workspaceId;
    const { format = "csv", sessionId, ...filters } = req.query;

    if (!workspaceId) {
      return res.status(400).json({ error: "workspaceId não identificado para o usuário." });
    }
    if (!sessionId) {
      return res.status(400).json({ error: "sessionId é obrigatório na query." });
    }

    const fileBuffer = await exportUserContacts(workspaceId, { ...filters, sessionId }, format);

    await logAudit({
      userId: req.user.id,
      action: "export",
      entity: "Contact",
      entityId: null,
      payload: { filters, format },
    });

    res.setHeader("Content-Disposition", `attachment; filename=contacts_export.${format}`);
    res.send(fileBuffer);
  } catch (error) {
    console.error("❌ Erro ao exportar contatos:", error);
    res.status(500).json({
      error: "Erro interno do servidor",
      details: error.message,
    });
  }
}

/**
 * Edição em massa de contatos.
 * Recebe lista de IDs, atualiza atributos.
 */
export async function bulkUpdateContactsController(req, res) {
  try {
    const userId = req.user.id;
    const workspaceId = req.user.workspaceId;
    const { contactIds, updates, sessionId } = req.body;

    if (!workspaceId) {
      return res.status(400).json({ error: "workspaceId não identificado para o usuário." });
    }
    if (!sessionId) {
      return res.status(400).json({ error: "sessionId é obrigatório no body." });
    }
    if (!Array.isArray(contactIds) || contactIds.length === 0 || typeof updates !== "object") {
      return res.status(400).json({ error: "Parâmetros obrigatórios: contactIds[] e updates" });
    }

    const result = await bulkUpdateContacts(userId, workspaceId, contactIds, updates, sessionId);

    await logAudit({
      userId,
      action: "bulkUpdate",
      entity: "Contact",
      entityId: null,
      payload: { contactIds, updates, sessionId },
    });

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("❌ Erro em edição em massa de contatos:", error);
    res.status(500).json({
      error: "Erro interno do servidor",
      details: error.message,
    });
  }
}

/**
 * Sincroniza contatos do WhatsApp da sessão ativa para o banco.
 * POST /api/contacts/sync-whatsapp
 * Body: { sessionId }
 */
export async function syncContactsFromWhatsapp(req, res) {
  try {
    const { id: userId, workspaceId } = req.user;
    const { sessionId } = req.body;

    if (!sessionId) {
      return res.status(400).json({ error: "sessionId obrigatório" });
    }
    if (!workspaceId) {
      return res.status(400).json({ error: "Workspace não identificado para o usuário." });
    }

    const stats = await syncWhatsappContacts(userId, sessionId, workspaceId);

    res.status(200).json({
      success: true,
      ...stats
    });
  } catch (error) {
    console.error("❌ Erro ao sincronizar contatos WhatsApp:", error);
    res.status(500).json({ error: "Erro ao sincronizar contatos", details: error.message });
  }
}

/**
 * Delegar responsável para um contato e materializar/atualizar o Lead "Espontâneo".
 * POST /api/contacts/:contactId/assign-responsible  { responsibleId }
 */
export async function assignResponsibleToContactController(req, res) {
  try {
    const userId = req.user.id;
    const { contactId } = req.params;
    const { responsibleId } = req.body;

    if (!contactId || !responsibleId) {
      return res.status(400).json({ error: "Parâmetros obrigatórios: contactId e responsibleId" });
    }

    const result = await assignResponsibleToContactService({ userId, contactId, responsibleId });
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.error("❌ Erro ao delegar responsável:", error);
    return res.status(500).json({ error: "Erro ao delegar responsável", details: error.message });
  }
}

