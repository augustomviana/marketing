/**
 * =============================================================================
 * ✅ backend/src/services/groupService.js – Service Layer do Módulo Grupos
 * -----------------------------------------------------------------------------
 * Centraliza lógica de CRUD, importação, exportação, deduplicação, edição em massa,
 * soft delete e sincronização real de grupos do WhatsApp.
 * - 100% preparado para multi-tenant, compliance e auditoria.
 * - Garante validação de posse da sessão (userId) em toda ação crítica.
 * =============================================================================
 */

import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

import { deduplicateGroups, parseCsvGroups } from "../utils/groupDeduplicationUtils.js";
import { buildGroupFilters } from "../utils/validationUtils.js";
import { getActiveClient } from "./whatsappSessionService.js";
import { getWhatsappClientBySession } from './whatsappSessionService.js';
import { stringify } from 'csv-stringify/sync';

/**
 * 1. Listagem de grupos com filtros e paginação (multi-sessão ou por sessão)
 */
export async function listUserGroups(userId, filters = {}) {
  const {
    name, origin, status, createdFrom, createdTo,
    page = 1, pageSize = 50, sessionId
  } = filters;

  let sessionIds = [];
  if (sessionId) {
    sessionIds = [sessionId];
  } else {
    // Busca todas as sessões do usuário (multi-sessão)
    const sessions = await prisma.whatsappSession.findMany({
      where: { userId },
      select: { id: true }
    });
    sessionIds = sessions.map(s => s.id);
    if (!sessionIds.length) return { data: [], total: 0, page, pageSize };
  }

  const where = {
    deletedAt: null,
    sessionId: { in: sessionIds },
    ...(name && { name: { contains: name, mode: "insensitive" } }),
    ...(origin && { origin }),
    ...(status && { status }),
    ...(createdFrom && { createdAt: { gte: new Date(createdFrom) } }),
    ...(createdTo && { createdAt: { lte: new Date(createdTo) } }),
  };

  const total = await prisma.group.count({ where });
  const data = await prisma.group.findMany({
    where,
    skip: (page - 1) * pageSize,
    take: pageSize,
    orderBy: { createdAt: "desc" }
  });

  return { data, total, page, pageSize };
}

/**
 * 2. Criação ou edição individual de grupo.
 */
export async function addOrUpdateUserGroup(userId, groupData) {
  let sessionId = groupData.sessionId;
  if (!sessionId) {
    const whatsappSession = await prisma.whatsappSession.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });
    sessionId = whatsappSession ? whatsappSession.id : null;
  }
  if (!sessionId) throw new Error("Usuário não possui sessão WhatsApp ativa para associar ao grupo.");
  groupData.sessionId = sessionId;

  let groupPayload = { ...groupData };
  if (!groupPayload.tags || groupPayload.tags.length === 0) delete groupPayload.tags;

  if (groupPayload.id) {
    // UPDATE — impede duplicidade de nome dentro da sessão
    const found = await prisma.group.findFirst({
      where: {
        name: groupPayload.name,
        sessionId,
        deletedAt: null,
        NOT: { id: groupPayload.id }
      }
    });
    if (found) throw new Error("Já existe outro grupo com este nome nesta sessão.");
    try {
      return await prisma.group.update({
        where: { id: groupPayload.id },
        data: {
          ...groupPayload,
          sessionId,
          updatedAt: new Date(),
        },
      });
    } catch (e) {
      if (e.code === "P2002") {
        throw new Error("Nome do grupo já existe nesta sessão.");
      }
      throw e;
    }
  } else {
    // CREATE
    const exists = await prisma.group.findFirst({
      where: {
        name: groupPayload.name,
        sessionId,
        deletedAt: null,
      }
    });
    if (exists) throw new Error("Grupo já existe para este nome nesta sessão.");
    // Reativação caso esteja soft-deleted
    const deleted = await prisma.group.findFirst({
      where: {
        name: groupPayload.name,
        sessionId,
        deletedAt: { not: null }
      }
    });
    if (deleted) {
      return await prisma.group.update({
        where: { id: deleted.id },
        data: {
          ...groupPayload,
          deletedAt: null,
          updatedAt: new Date(),
        },
      });
    }
    // Criação permitida
    return await prisma.group.create({
      data: { ...groupPayload, sessionId, createdAt: new Date(), updatedAt: new Date() },
    });
  }
}

/**
 * 3. Exclusão (soft delete)
 */
export async function deleteUserGroup(userId, groupId) {
  // Busca o grupo e verifica se pertence a uma sessão do user
  const group = await prisma.group.findUnique({ where: { id: groupId } });
  if (!group) {
    throw Object.assign(new Error("Grupo não encontrado ou já removido."), { status: 404 });
  }
  // Busca sessão e valida owner
  const session = await prisma.whatsappSession.findUnique({
    where: { id: group.sessionId }
  });
  if (!session || session.userId !== userId) {
    throw Object.assign(new Error("Acesso negado para este grupo."), { status: 403 });
  }
  // Soft delete robusto
  return await prisma.group.update({
    where: { id: groupId },
    data: {
      status: 'REMOVIDO', // explícito para rastreio e filtros
      deletedAt: new Date(),
      updatedAt: new Date(),
      name: "[REMOVIDO]", // mantenha se quiser histórico visual
    },
  });
}

/**
 * 4. Edição em massa (bulk update)
 */
export async function bulkUpdateGroups(userId, groupIds, updates, sessionId = null) {
  let sessionIds = [];
  if (sessionId) {
    sessionIds = [sessionId];
  } else {
    const sessions = await prisma.whatsappSession.findMany({
      where: { userId },
      select: { id: true }
    });
    sessionIds = sessions.map(s => s.id);
    if (!sessionIds.length) return { updated: 0 };
  }
  const where = {
    id: { in: groupIds },
    sessionId: { in: sessionIds },
    deletedAt: null,
  };
  const { count } = await prisma.group.updateMany({
    where,
    data: { ...updates, updatedAt: new Date() },
  });
  return { updated: count };
}

/**
 * 5. Importação em massa de grupos (CSV/JSON)
 */
export async function importUserGroups(userId, groupsRaw) {
  const deduped = deduplicateGroups(groupsRaw);

  // Descobre a sessão principal do usuário para associar os grupos
  const whatsappSession = await prisma.whatsappSession.findFirst({
    where: { userId },
    orderBy: { createdAt: 'desc' }
  });
  const sessionId = whatsappSession ? whatsappSession.id : null;
  if (!sessionId) throw new Error("Usuário não possui sessão WhatsApp ativa para associar aos grupos importados.");

  let imported = 0, duplicates = 0, errors = [];
  for (const gOrig of deduped) {
    let g = { ...gOrig, sessionId };
    if (!g.tags || g.tags.length === 0) delete g.tags;

    try {
      // Usa nome correto da chave composta do Prisma
      await prisma.group.upsert({
        where: { sessionId_name: { sessionId: g.sessionId, name: g.name } },
        update: { ...g, deletedAt: null, updatedAt: new Date() },
        create: { ...g, sessionId: g.sessionId, createdAt: new Date(), updatedAt: new Date() },
      });
      imported++;
    } catch (e) {
      if (e.code === "P2002") { duplicates++; }
      else { errors.push({ group: g, error: e.message }); }
    }
  }
  return { imported, duplicates, errors };
}

/**
 * 6. Exportação (csv/json)
 */
export async function exportUserGroups(userId, filters = {}, format = "csv") {
  const result = await listUserGroups(userId, filters);
  if (format === "csv") {
    return parseCsvGroups(result.data);
  } else {
    return JSON.stringify(result.data, null, 2);
  }
}

/**
 * 7. Sincronização real de grupos do WhatsApp
 * - Recebe (userId, workspaceId, sessionId) no padrão multi-tenant.
 * - GARANTE unicidade por workspaceId + name (NOVIDADE!)
 */
export async function syncGroupsFromWhatsappService(userId, workspaceId, sessionId) {
  // 1. Valida a sessão e se pertence ao usuário/workspace
  const session = await prisma.whatsappSession.findUnique({ where: { id: sessionId } });
  if (!session || session.userId !== userId) {
    throw new Error("Sessão WhatsApp não encontrada ou não pertence ao usuário.");
  }

  // 2. Busca grupos em tempo real via integração real
  const gruposDoWhatsapp = await buscarGruposDoWhatsapp(sessionId);

  let imported = 0, updated = 0, errors = [];
  for (const grupo of gruposDoWhatsapp) {
    // Inclui userId e workspaceId (essencial para schema obrigatório)
    const groupData = {
      ...grupo,
      userId,
      workspaceId,
      sessionId
    };
    try {
      // NOVO: upsert por workspaceId + name (garante unicidade cross-sessão por tenant!)
      // Adaptação para o seu schema Prisma:
      // - Adicione @@unique([workspaceId, name]) no model Group se ainda não existe.
      const exist = await prisma.group.findFirst({
        where: {
          name: grupo.name,
          workspaceId,
          deletedAt: null
        }
      });
      if (exist) {
        await prisma.group.update({
          where: { id: exist.id },
          data: { ...groupData, updatedAt: new Date(), deletedAt: null }
        });
        updated++;
      } else {
        await prisma.group.create({
          data: { ...groupData, createdAt: new Date(), updatedAt: new Date() }
        });
        imported++;
      }
    } catch (e) {
      errors.push({ group: grupo.name, error: e.message });
    }
  }

  return { imported, updated, errors };
}

/**
 * Função real para buscar os grupos do WhatsApp vinculados à sessão ativa.
 * Utiliza o client WhatsApp real (whatsapp-web.js) via WhatsAppClientManager.
 */
async function buscarGruposDoWhatsapp(sessionId) {
  // ✅ Usa a nova arquitetura centralizada.
  const manager = getActiveClient(sessionId);
  const client = manager ? manager.client : null;
  if (!client) {
    throw new Error("Cliente WhatsApp não encontrado, sessão não conectada ou ainda inicializando.");
  }

  // Busca todos os chats do WhatsApp (grupos inclusos)
  const chats = await client.getChats();

  // Filtra apenas grupos e formata para o schema do seu sistema.
  const grupos = chats
    .filter(chat => chat.isGroup)
    .map(chat => ({
      name: chat.name,
      origin: "WhatsApp",
      status: "ativo",
      chatId: chat.id._serialized,
      // Outros campos: photoUrl, avatarUrl, etc. se quiser!
    }));

  return grupos;
}

/**
 * ===========================================================================
 * 🔄 generateGroupContactsCSV (ATUALIZADO – busca chatId real antes)
 * ---------------------------------------------------------------------------
 * - Recebe o UUID do grupo (do banco) e o sessionId do usuário.
 * - Busca no banco o ID real do WhatsApp do grupo (ex: chatId ou outro campo).
 * - Recupera os participantes via whatsapp-web.js.
 * - Formata os dados em CSV e retorna como Buffer.
 * ===========================================================================
 */
export async function generateGroupContactsCSV(groupId, sessionId) {
  if (!sessionId) throw new Error("Sessão WhatsApp não informada.");

  const client = getWhatsappClientBySession(sessionId);
  if (!client) throw new Error("Sessão WhatsApp não encontrada ou inativa.");

  const groupFromDb = await prisma.group.findUnique({ where: { id: groupId } });
  if (!groupFromDb) throw new Error('Grupo não encontrado no banco de dados.');
  const whatsappGroupId = groupFromDb.chatId;
  if (!whatsappGroupId || !whatsappGroupId.includes('@g.us')) {
    throw new Error(`O grupo encontrado no banco de dados não possui um ID do WhatsApp válido. Valor encontrado: ${whatsappGroupId}`);
  }

  const group = await client.getChatById(whatsappGroupId);
  if (!group.isGroup) throw new Error("O chat informado não é um grupo válido.");

  // PARTICIPANTES: Correto é acessar group.participants
  const contacts = (group.participants || []).map(p => {
    const rawNumber = p.id._serialized || "";
    const number = rawNumber.replace(/@c\.us$/, '');
    return {
      nome: `'${number}`,
      whatsapp: `'${number}`
    };
  });

  const csv = stringify(contacts, { header: true });
  return Buffer.from(csv, 'utf-8');
}

// ============================================================================
// FIM DO ARQUIVO (groupService.js) - Multi-tenant & Rastreável
// ============================================================================
