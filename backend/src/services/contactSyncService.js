/**
 * =============================================================================
 * ✅ backend/src/services/contactSyncService.js
 * -----------------------------------------------------------------------------
 * Serviço de Sincronização REAL de Contatos via WhatsApp-web.js
 * - Sincroniza contatos reais da sessão ativa WhatsApp para o banco de dados.
 * - Agora também captura e armazena o campo `photoUrl` (imagem de perfil).
 * - Opera de forma idempotente, multi-sessão e com logging detalhado.
 * - Compatível com multi-tenant (campo workspaceId obrigatório).
 * =============================================================================
 */

import { prisma } from "../prisma.js";
import { getWhatsappClientBySessionId } from "./sessionStoreService.js";

/**
 * Sincroniza todos os contatos reais do WhatsApp (sessão ativa) para o banco.
 *
 * @param {string} userId - ID do usuário autenticado (obrigatório)
 * @param {string} sessionId - ID da sessão WhatsApp (obrigatório)
 * @param {string|number} workspaceId - ID do workspace multi-tenant (obrigatório)
 * @returns {Promise<{imported: number, updated: number, errors: Array}>}
 */
export async function syncWhatsappContacts(userId, sessionId, workspaceId) {
  const client = await getWhatsappClientBySessionId(sessionId);

  console.log("[SYNC] Iniciando sincronização de contatos WhatsApp para userId=" + userId + ", sessionId=" + sessionId + ", workspaceId=" + workspaceId);

  if (!client) {
    console.error("[SYNC] Não foi encontrado client ativo para a sessão:", sessionId);
    throw new Error("Sessão WhatsApp não encontrada ou não conectada.");
  }

  console.log("[SYNC] WhatsApp Client encontrado! Buscando contatos...");
  if (client.info) console.log("[SYNC] client.info:", client.info);

  if (typeof client.getState === "function") {
    try {
      const state = await client.getState();
      console.log("[SYNC] Estado do client:", state);
    } catch (err) {
      console.warn("[SYNC] Falha ao obter estado do client:", err.message);
    }
  }

  if (typeof client.getContacts !== "function") {
    console.error("[SYNC] O método getContacts NÃO está disponível no client retornado!");
    throw new Error("O client WhatsApp retornado está inválido ou não conectado.");
  } else {
    console.log("[SYNC] O método getContacts está disponível.");
  }

  // 2. Carrega todos os contatos reais da sessão WhatsApp
  let contactsArr;
  try {
    contactsArr = await client.getContacts();
    console.log(`[SYNC] ${contactsArr.length} contatos recebidos da API WhatsApp.`);
  } catch (e) {
    console.error("[SYNC] Erro ao executar client.getContacts():", e.message, e.stack);
    throw new Error("Erro ao buscar contatos do WhatsApp: " + e.message);
  }

  let imported = 0, updated = 0, errors = [];

  for (const c of contactsArr) {
    try {
      // 3. Ignora grupos/broadcast/listas
      if (!c.isUser || !c.number) continue;

      // 4. Padroniza nome e número
      const nomeFinal = c.name || c.pushname || c.shortName || c.number || "Contato WhatsApp";
      const numeroFinal = c.number;
      const waId = c.id?._serialized || null;

      // 5. Tenta buscar imagem de perfil (photoUrl)
      let photoUrl = null;
      try {
        photoUrl = await client.getProfilePicUrl(waId);
        console.log(`[SYNC] Foto capturada para ${numeroFinal}: ${photoUrl}`);
      } catch (picErr) {
        console.warn(`[SYNC] Não foi possível obter foto para ${numeroFinal}: ${picErr.message}`);
      }

      // 6. Verifica existência no banco (usando o índice correto do Prisma)
      const exists = await prisma.contact.findUnique({
        where: {
          userId_phoneNumber_workspaceId: {
            userId,
            phoneNumber: numeroFinal,
            workspaceId
          }
        }
      });

      // 7. Atualiza ou reativa
      if (exists && !exists.deletedAt) {
        updated++;
        await prisma.contact.update({
          where: { id: exists.id },
          data: {
            name: nomeFinal,
            waId,
            origin: "WhatsApp",
            sessionId,
            photoUrl,
            updatedAt: new Date(),
            deletedAt: null,
            workspace: { connect: { id: workspaceId } }
          }
        });
        console.log(`[SYNC] Contato ATUALIZADO (${numeroFinal}) - ${nomeFinal}`);
      } else if (exists && exists.deletedAt) {
        updated++;
        await prisma.contact.update({
          where: { id: exists.id },
          data: {
            name: nomeFinal,
            waId,
            origin: "WhatsApp",
            sessionId,
            photoUrl,
            updatedAt: new Date(),
            deletedAt: null,
            workspace: { connect: { id: workspaceId } }
          }
        });
        console.log(`[SYNC] Contato REATIVADO (${numeroFinal}) - ${nomeFinal}`);
      }

      // 8. Insere novo (agora sempre conecta workspace!)
      else if (!exists) {
        imported++;
        await prisma.contact.create({
          data: {
            name: nomeFinal,
            phoneNumber: numeroFinal,
            waId,
            origin: "WhatsApp",
            sessionId,
            photoUrl,
            createdAt: new Date(),
            updatedAt: new Date(),
            user: { connect: { id: userId } },
            workspace: { connect: { id: workspaceId } }
          }
        });

        console.log(`[SYNC] Contato IMPORTADO (${numeroFinal}) - ${nomeFinal}`);
      }
    } catch (err) {
      console.error("[SYNC] Erro ao importar contato:", c.number, err.message);
      errors.push({ contact: c.number, error: err.message });
    }
  }

  console.log(`[SYNC] Sincronização finalizada: imported=${imported}, updated=${updated}, errors=${errors.length}`);
  if (errors.length > 0) {
    console.warn("[SYNC] Erros detalhados:", errors);
  }

  return { imported, updated, errors };
}
