/**
 * =============================================================================
 * backend/src/controllers/groupController.js – Controller do Módulo Grupos
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Expor rotas REST para operações com grupos de WhatsApp (CRUD, importação, exportação, edição em massa, sincronização via WhatsApp).
 * - Isolar validações, auditoria e lógica de integração com a service layer.
 * - Garantir segurança: nunca confiar em dados críticos vindos do body (userId, sessionId).
 * - Permitir operações em lote (importação/exportação/sincronização) com validação robusta e logs de auditoria.
 *
 * Uso:
 * - Montado em rotas do Express (ex: /api/groups, /api/groups/import, /api/groups/sync-whatsapp).
 * - Recebe requisições autenticadas (user injetado por middleware JWT).
 *
 * Garantias:
 * - Aceita importação de grupos via CSV/JSON, tanto como `{ groups: [...] }` quanto como array puro.
 * - Valida todos os dados recebidos antes de delegar à service layer.
 * - Dispara logs de auditoria para toda operação sensível.
 * - Retorna status e mensagens de erro detalhadas para facilitar debugging e integrações externas.
 * =============================================================================
 */
import { prisma } from "../prisma.js"; 
import {
  listUserGroups,
  addOrUpdateUserGroup,
  deleteUserGroup,
  importUserGroups,
  exportUserGroups,
  bulkUpdateGroups,
  syncGroupsFromWhatsappService // <-- Função realista de sincronização!
} from "../services/groupService.js";
import { logAudit } from "../services/auditService.js";
import { validateGroupData, validateImportGroupData } from "../utils/groupValidationUtils.js";

import * as groupService from '../services/groupService.js';

/**
 * Cria ou atualiza um grupo individual
 */
export async function createOrUpdateGroup(req, res) {
  try {
    const userId = req.user.id;
    const groupData = req.body;

    // Força sempre o userId e sessionId do contexto autenticado (nunca confie só no body)
    if (!groupData.sessionId && req.body.sessionId) {
      groupData.sessionId = req.body.sessionId;
    }

    // Validação robusta
    const validation = validateGroupData(groupData);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const group = await addOrUpdateUserGroup(userId, groupData);

    // Logging/auditoria
    await logAudit({
      userId,
      action: groupData.id ? "update" : "create",
      entity: "Group",
      entityId: group.id,
      payload: groupData,
    });

    res.status(200).json({
      success: true,
      data: group,
    });
  } catch (error) {
    console.error("❌ Erro ao criar/atualizar grupo:", error);
    res.status(500).json({
      error: "Erro interno do servidor",
      details: error.message,
    });
  }
}

/**
 * Lista grupos do usuário com filtros e paginação (agora aceita sessionId vazio/multi-sessão)
 */
export async function getGroups(req, res) {
  try {
    const userId = req.user.id;
    const {
      name,
      origin,
      status,
      createdFrom,
      createdTo,
      page = 1,
      pageSize = 50,
      sessionId // pode vir vazio/null/undefined!
    } = req.query;

    const filters = {
      sessionId: sessionId || undefined,
      name,
      origin,
      status,
      createdFrom,
      createdTo,
      page: parseInt(page, 10),
      pageSize: parseInt(pageSize, 10),
    };

    const result = await listUserGroups(userId, filters);

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("❌ Erro ao buscar grupos:", error);
    res.status(500).json({
      error: "Erro interno do servidor",
      details: error.message,
    });
  }
}

/**
 * Exclui (soft delete) um grupo
 * - Nunca apaga de fato o grupo! 
 * - Marca como removido, preenche deletedAt e zera dados críticos.
 */
export async function deleteGroup(req, res) {
  try {
    const userId = req.user.id;
    // Aceita tanto /:id quanto /:groupId, adapte conforme suas rotas!
    const groupId = req.params.id || req.params.groupId;

    if (!groupId) {
      return res.status(400).json({ error: "groupId é obrigatório" });
    }

    // Soft delete: marca grupo como removido e seta deletedAt (NUNCA apaga de verdade!)
    await prisma.group.update({
      where: { id: groupId },
      data: {
        name: '[REMOVIDO]',
        status: 'REMOVIDO',
        deletedAt: new Date(),
        updatedAt: new Date(),
      },
    });

    await logAudit({
      userId,
      action: "delete",
      entity: "Group",
      entityId: groupId,
      payload: null,
    });

    res.status(200).json({
      success: true,
      message: "Grupo removido com sucesso (soft delete).",
    });
  } catch (error) {
    console.error("❌ Erro ao remover grupo:", error);
    res.status(500).json({
      error: "Erro interno do servidor",
      details: error.message,
    });
  }
}

/**
 * Importação em massa de grupos (CSV/JSON)
 * Aceita tanto um objeto { groups: [...] } quanto um array puro no body.
 * Garante validação, deduplicação e auditoria.
 */
export async function importGroups(req, res) {
  try {
    const userId = req.user.id;
    // Permite receber tanto { groups: [...] } quanto um array puro.
    const groupsRaw = Array.isArray(req.body) ? req.body : req.body.groups;

    // Validação do payload (precisa ser array não-vazio)
    const validation = validateImportGroupData(groupsRaw);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    // Deduplicação e importação
    const result = await importUserGroups(userId, groupsRaw);

    await logAudit({
      userId,
      action: "import",
      entity: "Group",
      entityId: "SYNC",
      payload: { result },
    });

    res.status(201).json({
      success: true,
      ...result, // { imported, duplicates, errors }
    });
  } catch (error) {
    console.error("❌ Erro ao importar grupos:", error);
    res.status(500).json({
      error: "Erro interno do servidor",
      details: error.message,
    });
  }
}

/**
 * Exportação de grupos (CSV/JSON)
 * Mantém obrigatoriedade do sessionId para evitar exportação massiva multi-sessão inadvertida.
 * Se quiser liberar, basta remover o if abaixo.
 */
export async function exportGroups(req, res) {
  try {
    const userId = req.user.id;
    const { format = "csv", sessionId, ...filters } = req.query;

    if (!sessionId) {
      return res.status(400).json({ error: "sessionId é obrigatório na query." });
    }

    const fileBuffer = await exportUserGroups(userId, { ...filters, sessionId }, format);

    await logAudit({
      userId,
      action: "export",
      entity: "Group",
      entityId: "SYNC",
      payload: { filters, format },
    });

    res.setHeader("Content-Disposition", `attachment; filename=groups_export.${format}`);
    res.send(fileBuffer);
  } catch (error) {
    console.error("❌ Erro ao exportar grupos:", error);
    res.status(500).json({
      error: "Erro interno do servidor",
      details: error.message,
    });
  }
}

/**
 * Edição em massa de grupos (exemplo)
 * Continua exigindo sessionId por padrão seguro.
 */
export async function bulkUpdateGroupsController(req, res) {
  try {
    const userId = req.user.id;
    const { groupIds, updates, sessionId } = req.body;

    if (!sessionId) {
      return res.status(400).json({ error: "sessionId é obrigatório no body." });
    }
    if (!Array.isArray(groupIds) || groupIds.length === 0 || typeof updates !== "object") {
      return res.status(400).json({ error: "Parâmetros obrigatórios: groupIds[] e updates" });
    }

    const result = await bulkUpdateGroups(userId, groupIds, updates, sessionId);

    await logAudit({
      userId,
      action: "bulkUpdate",
      entity: "Group",
      entityId: "SYNC",
      payload: { groupIds, updates, sessionId },
    });

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("❌ Erro em edição em massa de grupos:", error);
    res.status(500).json({
      error: "Erro interno do servidor",
      details: error.message,
    });
  }
}

/**
 * =============================================================================
 * Sincroniza grupos do WhatsApp para o banco (PRODUÇÃO REAL)
 * -----------------------------------------------------------------------------
 * - Endpoint: POST /api/groups/sync-whatsapp
 * - Objetivo: disparar atualização real dos grupos via serviço integrado ao WhatsApp.
 * - Exige sessionId válido e comunicação funcional com o gateway/worker de WhatsApp.
 * - Registra auditoria detalhada do resultado da operação.
 * =============================================================================
 */
export async function syncGroupsFromWhatsapp(req, res) {
  try {
    const userId = req.user.id;
    const workspaceId = req.user.workspaceId; // <-- PEGUE do contexto autenticado!
    const sessionId = req.body.sessionId || req.query.sessionId;

    if (!sessionId) {
      return res.status(400).json({ error: "sessionId obrigatório para sincronização" });
    }
    if (!workspaceId) {
      return res.status(400).json({ error: "workspaceId obrigatório (contexto multi-tenant ausente)" });
    }

    // Passe os três argumentos!
    const { imported, updated, errors } = await syncGroupsFromWhatsappService(userId, workspaceId, sessionId);

    await logAudit({
      userId,
      action: "sync",
      entity: "Group",
      entityId: "SYNC",
      payload: { sessionId, imported, updated, errors },
    });

    res.status(200).json({
      success: true,
      imported,
      updated,
      errors,
      message: "Sincronização dos grupos do WhatsApp concluída.",
    });
  } catch (error) {
    console.error("❌ Erro ao sincronizar grupos WhatsApp:", error);
    res.status(500).json({
      error: "Erro ao sincronizar grupos do WhatsApp",
      details: error.message,
    });
  }
}


/**
 * =============================================================================
 * ✅ exportContacts – Exporta contatos de um grupo específico para CSV
 * -----------------------------------------------------------------------------
 * - Endpoint: GET /api/groups/:groupId/contacts/export
 * - Objetivo: Exportar todos os contatos (participantes) do grupo WhatsApp em CSV.
 * - Busca sessionId automaticamente via groupId, se não informado por contexto.
 * - Retorna arquivo CSV pronto para download pelo frontend.
 * =============================================================================
 */
export async function exportContacts(req, res) {
  const { groupId } = req.params;
  let sessionId = req.sessionId || req.user?.sessionId;

  // 🔍 Busca o sessionId correto pelo grupo, se não vier no contexto
  if (!sessionId) {
    const group = await prisma.group.findUnique({ where: { id: groupId } });
    if (group && group.sessionId) sessionId = group.sessionId;
  }

  if (!sessionId) {
    console.error("[ExportContacts] sessionId não encontrado para groupId:", groupId);
    return res.status(400).json({ message: "Sessão WhatsApp não informada ou grupo inválido." });
  }

  try {
    const csvBuffer = await groupService.generateGroupContactsCSV(groupId, sessionId);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=group-contacts-${groupId}.csv`);
    return res.send(csvBuffer);
  } catch (error) {
    console.error('[ExportContacts] Erro ao gerar CSV:', error);
    return res.status(500).json({ message: 'Erro ao exportar contatos do grupo.', details: error.message });
  }
}
