// backend/src/jobs/groupSyncJob.js

/**
 * =============================================================================
 * ✅ Job de Sincronização Real de Grupos WhatsApp para Base Local
 * -----------------------------------------------------------------------------
 * - Busca todos os grupos de uma sessão WhatsApp ativa (via whatsapp-web.js).
 * - Salva/atualiza grupos na tabela Group (inclui campo photoUrl).
 * - Marca como "REMOVIDO" e soft-delete todos os grupos que não existem mais na sessão.
 * - Adota logs detalhados para facilitar diagnóstico, auditoria e tracking em produção.
 * - Consome service centralizado, garantindo padrão DRY e compliance multi-tenant.
 * =============================================================================
 */

import { prisma } from '../prisma.js';
import { getClientBySessionId } from '../services/whatsAppClientManager.js';

/**
 * Sincroniza grupos reais do WhatsApp para a base local (multi-tenant, idempotente).
 * @param {string} userId      ID do usuário dono da sessão
 * @param {string} sessionId   (opcional) ID da sessão WhatsApp; se não informado, busca a última conectada
 * @returns {Promise<{ imported: number, updated: number, skipped: number, errors: any[] }>}
 */
export async function syncGroupsFromWhatsapp(userId, sessionId = null) {
  // 1. Descobre a sessão ativa, se não passada explicitamente
  sessionId = sessionId || (await getLastActiveSessionId(userId));
  if (!sessionId) throw new Error("Usuário não possui sessão WhatsApp ativa.");

  // 2. Obtém client puro da sessão ativa via entrypoint universal
  const client = getClientBySessionId(sessionId);
  if (!client || !client.client) {
    throw new Error("Não há WhatsApp client ativo para essa sessão.");
  }

  // 3. Busca todos os chats da sessão
  let chats;
  try {
    chats = await client.client.getChats();
  } catch (e) {
    throw new Error("Falha ao buscar chats do WhatsApp: " + e.message);
  }

  // 4. Filtra apenas grupos e formata estrutura
  const whatsGroups = chats
    .filter(chat => chat.isGroup)
    .map(chat => ({
      id: typeof chat.id === "object" ? chat.id._serialized : chat.id, // chatId real
      name: chat.name,
      status: "ATIVO",
      origin: "whatsapp"
      // ⚠️ Adapte para incluir outros campos obrigatórios no seu schema (userId, workspaceId) se precisar
    }));

  let imported = 0, updated = 0, skipped = 0, errors = [];

  for (const g of whatsGroups) {
    let photoUrl = null;
    try {
      // Busca foto do grupo (pode ser null)
      if (g.id) {
        console.log(`[DEBUG][GRUPO] Obtendo foto para groupId=${g.id}`);
        photoUrl = await client.client.getProfilePicUrl(g.id);
      }
    } catch (e) {
      photoUrl = null;
      console.warn(`[SYNC][GRUPO] Erro ao obter foto do grupo '${g.name}' (${g.id}): ${e.message}`);
    }

    // Log para auditoria: sempre mostra nome, id e resultado da foto
    console.log(`[SYNC][GRUPO] Nome: ${g.name} | groupId: ${g.id} | photoUrl: ${photoUrl}`);

    try {
      // Upsert baseado em sessionId + name. Adicione campos obrigatórios como userId/workspaceId se seu schema exigir!
      const res = await prisma.group.upsert({
        where: { sessionId_name: { sessionId, name: g.name } },
        update: { ...g, photoUrl, updatedAt: new Date(), deletedAt: null }, // Garante reativação caso grupo tenha voltado
        create: { ...g, sessionId, photoUrl, createdAt: new Date(), updatedAt: new Date() }
      });
      if (res.createdAt.getTime() === res.updatedAt.getTime()) imported++;
      else updated++;
    } catch (e) {
      errors.push({ group: g.name, error: e.message });
      skipped++;
    }
  }

  /**
   * Marca como "REMOVIDO" todos os grupos que existiam no banco, mas não vieram mais do WhatsApp.
   * Soft delete: status="REMOVIDO" e deletedAt = now().
   */
  const allGroupNamesFromWhatsapp = whatsGroups.map(g => g.name);
  await prisma.group.updateMany({
    where: {
      sessionId,
      name: { notIn: allGroupNamesFromWhatsapp },
      deletedAt: null // Só marca ativos
    },
    data: {
      status: "REMOVIDO",
      deletedAt: new Date(),
      updatedAt: new Date(),
    },
  });

  // Log para auditoria
  console.log(`[SYNC][GRUPO] Grupos removidos marcados como REMOVIDO para sessionId=${sessionId}`);

  return { imported, updated, skipped, errors };
}

/**
 * Busca a última sessão ativa de WhatsApp do usuário (helper interno)
 */
async function getLastActiveSessionId(userId) {
  const session = await prisma.whatsappSession.findFirst({
    where: { userId, status: "CONNECTED" },
    orderBy: { createdAt: "desc" }
  });
  return session ? session.id : null;
}
