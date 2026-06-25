/**
 * =============================================================================
 * ✅ backend/src/services/contactService.js – Service de Contatos (WhatsApp)
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Centralizar toda a lógica de CRUD, importação, exportação, deduplicação de contatos
 *   de WhatsApp, CSV e manual (exceto sincronização direta WhatsApp).
 * - Garantir robustez, prevenção de duplicidade, auditoria, multi-sessão e
 *   integração nativa com whatsapp-web.js (toda sync real fica em contactSyncService.js).
 * - Enforcement real de blacklist (ContactBlacklist) em todos os fluxos de criação e importação.
 * - Toda função aqui deve ser transacional, segura e idempotente.
 * - Agora, toda operação usa a chave composta userId + phoneNumber + workspaceId.
 * =============================================================================
 */

import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

import { deduplicateContacts, parseCsvContacts } from "../utils/deduplicationUtils.js";
import { buildContactFilters } from "../utils/validationUtils.js";
import { addTagToLead } from '../services/leadTagService.js';


/**
 * ---------------------------------------------------------------------------
 * 🔒 Enforcement Blacklist: checa se número está bloqueado globalmente ou no workspace.
 * ---------------------------------------------------------------------------
 * @param {string} phoneNumber - Número a consultar na blacklist
 * @param {string} workspaceId - Workspace de referência
 * @throws {Error} Se número estiver na blacklist
 */
async function enforceBlacklist(phoneNumber, workspaceId) {
  if (!phoneNumber) return;
  const found = await prisma.contactBlacklist.findFirst({
    where: {
      phoneNumber,
      OR: [
        { workspaceId },       // Blacklist local do workspace
        { workspaceId: null }, // Blacklist global (para todos)
      ]
    }
  });
  if (found) {
    throw new Error(
      `Número ${phoneNumber} bloqueado por blacklist (${found.reason || "motivo não informado"}).`
    );
  }
}

/**
 * =============================================================================
 * 1. Listagem de contatos (com filtros avançados, paginação, multi-sessão)
 * -----------------------------------------------------------------------------
 * - Filtra por workspaceId (todos os usuários do workspace).
 * - Inclui tags e grupos relacionados.
 * =============================================================================
 */
export async function listWorkspaceContacts(workspaceId, filters = {}) {
  const {
    name, phoneNumber, groupId, tag, blocked, createdFrom, createdTo,
    page = 1, pageSize = 50, sessionId
  } = filters;

  const where = {
    workspaceId,
    deletedAt: null,
    ...(sessionId && { sessionId }),
    ...(name && { name: { contains: name, mode: "insensitive" } }),
    ...(phoneNumber && { phoneNumber: { contains: phoneNumber } }),
    ...(typeof blocked === "boolean" && { blocked }),
    ...(createdFrom && { createdAt: { gte: new Date(createdFrom) } }),
    ...(createdTo && { createdAt: { lte: new Date(createdTo) } }),
    // TODO: busca por grupoId/tag via relations futuras
  };

  const total = await prisma.contact.count({ where });
  const data = await prisma.contact.findMany({
    where,
    skip: (page - 1) * pageSize,
    take: pageSize,
    orderBy: { createdAt: "desc" },
    include: {
      tags: { include: { tag: true } },
      groups: { include: { group: true } },
    },
  });

  return { data, total, page, pageSize };
}

/**
 * =============================================================================
 * 2. Criação/edição individual (upsert seguro por userId + phoneNumber + workspaceId)
 * -----------------------------------------------------------------------------
 * - Nunca cria duplicidade (mesmo user + número + workspace).
 * - Se excluído via soft-delete, reativa.
 * - Garante que sempre haverá sessionId válido.
 * - Enforcement de blacklist: impede qualquer criação/reativação/edição de número bloqueado.
 * =============================================================================
 */
export async function addOrUpdateUserContact(userId, workspaceId, contactData) {
  let sessionId = contactData.sessionId;
  if (!sessionId) {
    // Busca última sessão WhatsApp ativa do usuário (garantia multi-sessão)
    const whatsappSession = await prisma.whatsappSession.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" }
    });
    sessionId = whatsappSession ? whatsappSession.id : null;
  }

  if (!sessionId) {
    throw new Error("Usuário não possui sessão WhatsApp ativa para associar ao contato.");
  }
  contactData.sessionId = sessionId;

  let contactPayload = { ...contactData, workspaceId };

  if (!contactPayload.tags || contactPayload.tags.length === 0) delete contactPayload.tags;
  if (!contactPayload.groups || contactPayload.groups.length === 0) delete contactPayload.groups;

  // === Enforcement Blacklist: nunca permite criar nem editar se o número está bloqueado
  await enforceBlacklist(contactPayload.phoneNumber, workspaceId);

  // Atualização
  if (contactPayload.id) {
    // Impede duplicidade por número em outro contato no mesmo workspace
    const found = await prisma.contact.findFirst({
      where: {
        userId,
        workspaceId,
        phoneNumber: contactPayload.phoneNumber,
        deletedAt: null,
        NOT: { id: contactPayload.id }
      }
    });
    if (found) throw new Error("Já existe outro contato com este número para este usuário e workspace.");

    // Atualiza contato existente
    return await prisma.contact.update({
      where: { id: contactPayload.id },
      data: {
        ...contactPayload,
        sessionId,
        updatedAt: new Date(),
      },
    });
  } else {
    // Criação: impede duplicidade (reativa se soft-deleted)
    const exists = await prisma.contact.findUnique({
      where: {
        userId_phoneNumber_workspaceId: {
          userId,
          phoneNumber: contactPayload.phoneNumber,
          workspaceId
        }
      }
    });
    // REATIVAÇÃO AUTOMÁTICA: se já existe mas foi soft-deletado ou está bloqueado
    if (exists) {
      if (exists.deletedAt || exists.blocked === true) {
        return await prisma.contact.update({
          where: { id: exists.id },
          data: {
            ...contactPayload,
            blocked: false,          // garante retorno como ativo
            deletedAt: null,         // “desfaz” soft delete
            updatedAt: new Date(),
          },
        });
      }
      // continua impedindo duplicata “viva”
      throw new Error("Contato já existe para este número e workspace.");
    }

    // Criação normal
    return await prisma.contact.create({
      data: {
        ...contactPayload,
        userId,
        workspaceId,
        sessionId,
        createdAt: new Date(),
        updatedAt: new Date(),
        blocked: contactPayload.blocked === true ? true : false,
      }
    });
  }
}

/**
 * =============================================================================
 * 3. Exclusão (soft delete, nunca remove do banco)
 * -----------------------------------------------------------------------------
 * - Exclusão lógica: marca como blocked, deletedAt, limpa nome.
 * - Se for exclusão do tipo "ban/opt-out definitivo", adicione também à blacklist!
 * =============================================================================
 */
export async function deleteUserContact(userId, workspaceId, contactId, opts = {}) {
  // opts = { blacklist: true, reason: "..." }
  try {
    const contato = await prisma.contact.findFirst({
      where: { id: contactId, userId, workspaceId, deletedAt: null },
    });
    if (!contato) {
      throw Object.assign(new Error("Contato não encontrado ou já removido."), { status: 404 });
    }
    // Se for solicitado, adiciona à blacklist
    if (opts.blacklist === true && contato.phoneNumber) {
      await addNumberToBlacklist(contato.phoneNumber, workspaceId, userId, opts.reason || "Exclusão/banimento via delete");
    }
    return await prisma.contact.update({
      where: { id: contactId },
      data: {
        blocked: true,
        notes: null,
        name: "[REMOVIDO]",
        deletedAt: new Date(),
        updatedAt: new Date(),
      },
    });
  } catch (e) {
    if (e.code === "P2025" || e.status === 404) {
      throw Object.assign(new Error("Contato não encontrado."), { status: 404 });
    }
    throw e;
  }
}

/**
 * =============================================================================
 * 4. Bloqueio/desbloqueio individual
 * -----------------------------------------------------------------------------
 * - Se blocked=true, não permite desbloquear se estiver na blacklist.
 * - Se blocked=true + opção, pode adicionar à blacklist (ban definitivo).
 * =============================================================================
 */
export async function blockOrUnblockContact(userId, workspaceId, contactId, blocked, opts = {}) {
  const contato = await prisma.contact.findUnique({ where: { id: contactId } });
  if (!contato) throw new Error("Contato não encontrado.");

  // Tentativa de DESBLOQUEAR → não permitir se estiver na blacklist
  if (blocked === false) {
    await enforceBlacklist(contato.phoneNumber, workspaceId); // lança erro se estiver em blacklist
  }

  // Ao BLOQUEAR e se solicitado, adiciona à blacklist
  if (blocked === true && opts.blacklist === true && contato.phoneNumber) {
    await addNumberToBlacklist(
      contato.phoneNumber,
      workspaceId,
      userId,
      opts.reason || "Bloqueio manual"
    );
  }

  return await prisma.contact.update({
    where: { id: contactId },
    data: { blocked, updatedAt: new Date() },
  });
}

/**
 * =============================================================================
 * 5. Edição em massa (bulk update)
 * -----------------------------------------------------------------------------
 * - Permite atualizar vários contatos de uma vez (por sessionId, grupo, etc).
 * - Se atualizar blocked=true, aplica enforcement de blacklist para todos.
 * =============================================================================
 */
export async function bulkUpdateContacts(userId, workspaceId, contactIds, updates, sessionId = null) {
  // Desbloqueio em massa → NÃO permitir se estiver em blacklist
  if (updates.blocked === false) {
    const contatos = await prisma.contact.findMany({
      where: { id: { in: contactIds }, workspaceId, deletedAt: null }
    });
    for (const c of contatos) {
      await enforceBlacklist(c.phoneNumber, workspaceId); // lança se em blacklist
    }
  }

  const where = {
    userId,
    workspaceId,
    id: { in: contactIds },
    deletedAt: null,
    ...(sessionId && { sessionId }),
  };
  const { count } = await prisma.contact.updateMany({
    where,
    data: { ...updates, updatedAt: new Date() },
  });
  return { updated: count };
}

/**
 * =============================================================================
 * 6. Importação em massa (CSV/JSON, deduplicação, validação, multi-sessão)
 * -----------------------------------------------------------------------------
 * - Deduplica contatos pelo phoneNumber antes de persistir.
 * - Associa todos à última sessão WhatsApp ativa.
 * - Origem pode ser manual/CSV/planilha.
 * - Enforcement de blacklist: impede importação de números bloqueados.
 * =============================================================================
 */
export async function importUserContacts(userId, workspaceId, contactsRaw) {
  const deduped = deduplicateContacts(contactsRaw);

  const whatsappSession = await prisma.whatsappSession.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" }
  });
  const sessionId = whatsappSession ? whatsappSession.id : null;

  if (!sessionId) {
    throw new Error("Usuário não possui sessão WhatsApp ativa para associar aos contatos importados.");
  }

  let imported = 0, duplicates = 0, errors = [];
  for (const cOrig of deduped) {
    let c = { ...cOrig, sessionId, workspaceId };
    if (!c.tags || c.tags.length === 0) delete c.tags;
    if (!c.groups || c.groups.length === 0) delete c.groups;

    // === Enforcement Blacklist: impede importar contato banido!
    try {
      await enforceBlacklist(c.phoneNumber, workspaceId);
    } catch (e) {
      errors.push({ contact: c, error: e.message });
      continue;
    }

    try {
      await prisma.contact.upsert({
        where: {
          userId_phoneNumber_workspaceId: {
            userId,
            phoneNumber: c.phoneNumber,
            workspaceId
          }
        },
        update: { ...c, deletedAt: null, updatedAt: new Date(), blocked: false },
        create: { ...c, userId, workspaceId, createdAt: new Date(), updatedAt: new Date(), sessionId, blocked: false },
      });
      imported++;
    } catch (e) {
      if (e.code === "P2002") { duplicates++; }
      else { errors.push({ contact: c, error: e.message }); }
    }
  }
  return { imported, duplicates, errors };
}

/**
 * =============================================================================
 * 7. Exportação de contatos (CSV/JSON, com filtros)
 * =============================================================================
 */
export async function exportUserContacts(workspaceId, filters = {}, format = "csv") {
  const result = await listWorkspaceContacts(workspaceId, filters); // Busca sempre por workspaceId

  if (format === "csv") {
    return parseCsvContacts(result.data);
  } else {
    return JSON.stringify(result.data, null, 2);
  }
}

/**
 * =============================================================================
 * 8. Adiciona número à Blacklist (banimento definitivo)
 * -----------------------------------------------------------------------------
 * - Usar sempre que for preciso garantir que o número nunca mais será reimportado/criado.
 * - Motivo, usuário, workspace, etc.
 * =============================================================================
 */
export async function addNumberToBlacklist(phoneNumber, workspaceId, userId = null, reason = "") {
  if (!phoneNumber) return null;
  const already = await prisma.contactBlacklist.findFirst({
    where: { phoneNumber, workspaceId }
  });
  if (already) return already;
  return prisma.contactBlacklist.create({
    data: {
      phoneNumber,
      workspaceId,
      userId,
      reason,
      createdAt: new Date()
    }
  });
}

/**
 * =============================================================================
 * ✅ Service: assignResponsibleToContactService
 * -----------------------------------------------------------------------------
 * Garante a existência da campanha de sistema "Espontânea" (SPONTANEOUS) no
 * workspace do usuário e cria/atualiza o Lead vinculado ao contato informado,
 * definindo o responsável (member/user) indicado.
 *
 * - NÃO altera lógica legada de contatos.
 * - NÃO altera o módulo Campanhas além do necessário para materializar o lead.
 * - Emite evento de atualização do Kanban (quando Socket.IO estiver ligado).
 *
 * Requisitos:
 *  - userId: usuário autenticado (para obter workspaceId)
 *  - contactId: ID do contato recém-criado
 *  - responsibleId: ID do usuário (Member.userId) responsável
 * =============================================================================
 */
export async function assignResponsibleToContactService({ userId, contactId, responsibleId }) {
  // 1) Contexto do workspace
  const requester = await prisma.user.findUnique({
    where: { id: String(userId) },
    select: { id: true, workspaceId: true }
  });
  if (!requester || !requester.workspaceId) {
    throw new Error("workspaceId não identificado para o usuário.");
  }
  const workspaceId = requester.workspaceId;

  // 2) Valida contato no mesmo workspace
  const contact = await prisma.contact.findFirst({
    where: { id: String(contactId), workspaceId },
    select: { id: true, name: true, phoneNumber: true, workspaceId: true }
  });
  if (!contact) {
    throw new Error("Contato não encontrado neste workspace.");
  }

  // 3) Valida responsável (Member ativo do mesmo workspace)
  // Aceita tanto Member.id quanto User.id (do membro) no parâmetro `responsibleId`
  const member = await prisma.member.findFirst({
    where: {
      workspaceId,
      status: "ACTIVE",
      OR: [
        { id: String(responsibleId) },     // quando o front envia Member.id
        { userId: String(responsibleId) }, // quando envia User.id
      ],
    },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (!member) {
    throw new Error("Responsável inválido ou inativo para este workspace.");
  }

  // 4) Garante campanha de sistema "Espontânea" (SPONTANEOUS)
  //    Observação: alguns lugares usam 'nome' (pt-BR), outros 'name'.
  //    Mantemos 'nome' por consistência com campaignController.js.
  let spontaneous = await prisma.campaign.findFirst({
    where: { workspaceId, systemKey: "SPONTANEOUS" }
  });

  if (!spontaneous) {
    try {
      spontaneous = await prisma.campaign.create({
        data: {
          workspaceId,
          nome: "Espontânea",
          systemKey: "SPONTANEOUS",
          ownerId: String(member.user?.id || responsibleId),
        }
      });
    } catch (err) {
      // Race-condition entre duas criações simultâneas → tenta localizar de novo
      spontaneous = await prisma.campaign.findFirst({
        where: { workspaceId, systemKey: "SPONTANEOUS" }
      });
      if (!spontaneous) throw err;
    }
  }

  // 5) Upsert do Lead "Espontâneo" para ESTE contato nesta campanha
  //    - seu schema de Lead usa 'campanha_id' (ver campaignController.js).
  //    - se você tiver 'campaignId' ao invés de 'campanha_id', troque o campo.
  const campaignIdField = "campanha_id"; // ajuste para 'campaignId' se for o seu caso

  const whatsapp = contact.phoneNumber || ""; // fallback simples
  const nomeLead = contact.name || whatsapp || "Novo Lead";

  // Tenta localizar lead existente por (campanha + contato) OU (campanha + whatsapp)
  let lead = await prisma.lead.findFirst({
    where: {
      [campaignIdField]: spontaneous.id,
      OR: [
       { contactId: String(contact.id) },
        { whatsapp: whatsapp || "" } // fallback por número
      ]
    }
  });

  if (!lead) {
    // Cria Lead de entrada, marcando a origem 'espontânea'
      const dataCreate = {
   [campaignIdField]: spontaneous.id,   // mantém scalar
   nome: nomeLead,
   whatsapp,
   status: "Entrada",
   isSpontaneous: true,
   contactId:     String(contact.id),   // <- use FK escalar
   responsibleId: String(member.id),    // <- use FK escalar (Member.id)
 };

    lead = await prisma.lead.create({ data: dataCreate });
    try { await addTagToLead(lead.id, 'espontâneo'); } catch {}

  } else {
    // Atualiza responsável caso seu schema suporte no lead
     const dataUpdate = {
   responsibleId: String(member.id),
 };

    // Só atualiza se houver algo a atualizar
    if (Object.keys(dataUpdate).length) {
      lead = await prisma.lead.update({ where: { id: lead.id }, data: dataUpdate });
    }
  }

  // 6) Emite evento de atualização para o Kanban (se Socket.IO estiver disponível)
  try {
    const { getIO } = await import("../socket.js");
    getIO()?.emit("leads-update", {
      campaignId: spontaneous.id,
      leadId: lead.id,
      contactId: contact.id
    });
  } catch (_) {
    // Sem Socket.IO inicializado → segue sem falhar
  }

  // Retorno minimalista porém útil para a UI
  return {
    id: lead.id,
    campaignId: spontaneous.id,
    contactId: contact.id,
    delegatedTo: member.user?.name || member.user?.email || String(responsibleId)
  };
}


// ATENÇÃO: Não existe mais qualquer função de sincronização WhatsApp aqui!
// Para sincronizar contatos WhatsApp, use APENAS o contactSyncService.js!
