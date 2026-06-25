// backend/src/jobs/contactSyncJob.js

/**
 * =============================================================================
 * ✅ Job de Sincronização de Contatos WhatsApp Multi-Tenant
 * -----------------------------------------------------------------------------
 * Executa sincronização automática de contatos de uma sessão WhatsApp REAL,
 * garantindo deduplicação multiusuário, multi-workspace, usando chave composta:
 * (userId, phoneNumber, workspaceId).
 * -----------------------------------------------------------------------------
 * - Requer userId e workspaceId do usuário autenticado.
 * - Busca sessão ativa do usuário (ou sessionId explícito).
 * - Deduplica e faz upsert seguro via Prisma.
 * - Pronto para ambientes SaaS multiempresa/multiusuário.
 * =============================================================================
 */

import { prisma } from '../prisma.js';
import { getClientBySessionId } from '../services/whatsAppClientManager.js';

/**
 * Executa sincronização dos contatos do WhatsApp para o banco de dados.
 * @param {string} userId - ID do usuário autenticado
 * @param {string} workspaceId - ID do workspace do usuário autenticado
 * @param {string|null} sessionId - ID da sessão WhatsApp (opcional, busca última ativa se não enviado)
 * @returns {Promise<{ imported: number, updated: number, skipped: number, errors: any[] }>}
 */
export async function syncContactsFromWhatsapp(userId, workspaceId, sessionId = null) {
  // Busca sessionId ativo, se não enviado
  sessionId = sessionId || (await getLastActiveSessionId(userId, workspaceId));
  if (!sessionId) throw new Error("Usuário não possui sessão WhatsApp ativa.");

  // 1. Busca client WhatsApp real da sessão
  const client = await getClientBySessionId(sessionId);
  if (!client) throw new Error("WhatsApp client não está conectado para esta sessão.");

  // 2. Busca contatos reais via WhatsApp
  let whatsContacts = [];
  try {
    whatsContacts = await client.getContacts();
  } catch (err) {
    throw new Error("Erro ao buscar contatos reais do WhatsApp: " + err.message);
  }

  // 3. Normaliza contatos (exemplo para whatsapp-web.js)
  const normalizedContacts = whatsContacts
    .filter((c) => c.isMyContact && c.number) // só contatos reais salvos
    .map((c) => ({
      phoneNumber: "+" + c.number, // garantir formato E.164
      name: c.name || c.pushname || c.shortName || c.formattedName || null,
      avatarUrl: c.profilePicThumbObj?.eurl || null,
      origin: "whatsapp",
      importedFrom: "sync",
    }));

  let imported = 0, updated = 0, skipped = 0, errors = [];

  // 4. Deduplica e salva/atualiza no banco (agora usando chave composta com workspaceId)
  for (const c of normalizedContacts) {
    try {
      const res = await prisma.contact.upsert({
        where: {
          userId_phoneNumber_workspaceId: {
            userId,
            phoneNumber: c.phoneNumber,
            workspaceId, // chave composta multi-tenant
          }
        },
        update: {
          name: c.name,
          avatarUrl: c.avatarUrl,
          sessionId,
          origin: c.origin,
          importedFrom: c.importedFrom,
          updatedAt: new Date(),
        },
        create: {
          ...c,
          userId,
          workspaceId,
          sessionId,
          createdAt: new Date(),
          updatedAt: new Date(),
        }
      });
      if (res.createdAt.getTime() === res.updatedAt.getTime()) imported++;
      else updated++;
    } catch (e) {
      errors.push({ c, error: e.message });
      skipped++;
    }
  }

  // 5. (Opcional) Marque como REMOVED os contatos que não existem mais no WhatsApp
  // -- Implementação opcional para manter histórico limpo.

  return { imported, updated, skipped, errors };
}

/**
 * Busca a última sessão ativa de WhatsApp do usuário dentro do workspace.
 * @param {string} userId
 * @param {string} workspaceId
 * @returns {Promise<string|null>}
 */
async function getLastActiveSessionId(userId, workspaceId) {
  const session = await prisma.whatsappSession.findFirst({
    where: {
      userId,
      workspaceId,
      status: "CONNECTED"
    },
    orderBy: { createdAt: "desc" }
  });
  return session ? session.id : null;
}
