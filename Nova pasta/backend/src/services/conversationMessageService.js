// backend/src/services/conversationMessageService.js

/**
 * Serviço de Mensagens de Conversa
 * --------------------------------
 * Este módulo encapsula toda a lógica de persistência, consulta e atualização 
 * das mensagens relacionadas às conversas no sistema.
 * 
 * Responsabilidades principais:
 * - Criar mensagens novas com controle de status (pending, sent, failed, etc).
 * - Atualizar status, conteúdo e metadados das mensagens de forma segura, 
 *   respeitando as permissões do usuário (multi-tenant).
 * - Listar mensagens com suporte a paginação eficiente para histórico.
 * - Marcar mensagens como lidas.
 * - Gerenciar exclusão e integridade dos dados das mensagens.
 * - Garantir a correta associação entre mensagens locais e IDs do WhatsApp 
 *   (`wppMessageId`) para sincronização do estado da mensagem.
 * 
 * Tecnologias:
 * - Prisma ORM para comunicação com banco PostgreSQL.
 * - Estrutura multi-tenant para assegurar que usuários só acessem suas próprias mensagens.
 */

import { prisma } from '../prisma.js';

/**
 * Cria uma nova mensagem na conversa, já com status ("pending", "sent", "failed" etc).
 * Verifica duplicidade baseada em `wppMessageId` para evitar registros repetidos.
 * Garante associação correta à conversa e usuário.
 * 
 * @param {Object} data - Dados da mensagem (conversationId, body, isFromMe, etc).
 * @param {string} userId - ID do usuário dono da conversa.
 * @returns {Promise<Object>} - Mensagem criada no banco.
 * @throws {Error} - Se dados obrigatórios faltarem ou conversa não pertencer ao usuário.
 */
export async function createConversationMessage(data, userId) {
  if (!data?.conversationId || !data?.body) {
    throw new Error("conversationId e body são obrigatórios.");
  }

  // Evita duplicação silenciosa se a mensagem já existir no banco pelo wppMessageId
  if (data?.wppMessageId) {
    const exists = await prisma.conversationMessage.findFirst({
      where: { wppMessageId: data.wppMessageId }
    });
    if (exists) {
      console.warn('⚠️ Mensagem ignorada – wppMessageId duplicado detectado:', data.wppMessageId);
      return exists;
    }
  }

  // Confirma que a conversa pertence ao usuário para segurança multi-tenant
  const conversation = await prisma.conversation.findFirst({
    where: {
      id: data.conversationId,
      userId,
    },
  });

  if (!conversation) {
    throw new Error("Conversa não encontrada.");
  }

  // Define os campos "from" e "to" baseados na direção da mensagem
  const from = data.isFromMe ? userId : conversation.contactNumber;
  const to = data.isFromMe ? conversation.contactNumber : userId;

  return await prisma.conversationMessage.create({
    data: {
      conversationId: data.conversationId,
      from,
      to,
      body: data.body,
      isFromMe: data.isFromMe,
      timestamp: data.timestamp ?? new Date(),
      status: data.status ?? "pending",
      delivered: data.delivered ?? false,
      read: data.read ?? false,
      errorMessage: data.errorMessage ?? null,
      wppMessageId: data.wppMessageId ?? null,
    },
  });
}

/**
 * Atualiza o status e mensagem de erro (se existir) de uma mensagem específica,
 * garantindo que o usuário tenha permissão para atualizar.
 * 
 * @param {string} id - ID da mensagem a atualizar.
 * @param {string} userId - ID do usuário dono da mensagem.
 * @param {string} status - Novo status ("sent", "pending", "failed").
 * @param {string|null} errorMessage - Mensagem de erro (opcional).
 * @returns {Promise<Object>} - Mensagem atualizada.
 * @throws {Error} - Se mensagem não existir ou usuário não tiver permissão.
 */
export async function updateMessageStatus(id, userId, status, errorMessage = null) {
  const message = await prisma.conversationMessage.findUnique({
    where: { id },
    include: { conversation: true }
  });
  if (!message || message.conversation.userId !== userId) {
    throw new Error('Message not found or access denied');
  }
  return prisma.conversationMessage.update({
    where: { id },
    data: { status, errorMessage },
  });
}

/**
 * Lista todas as mensagens de uma conversa (sem paginação).
 * OBS: função deprecada, use listMessagesByConversationPaginated para produção.
 * 
 * @param {string} conversationId - ID da conversa.
 * @param {string} userId - ID do usuário dono da conversa.
 * @returns {Promise<Array>} - Lista de mensagens.
 * @throws {Error} - Se parâmetros inválidos ou sem permissão.
 */
export async function listMessagesByConversation(conversationId, userId) {
  if (!conversationId || !userId) throw new Error('Missing conversationId or userId');
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, userId },
  });
  if (!conversation) {
    throw new Error('Conversation not found or access denied');
  }
  return prisma.conversationMessage.findMany({
    where: { conversationId },
    orderBy: { timestamp: 'asc' }
  });
}

/**
 * Lista mensagens de uma conversa com paginação cursor-based (timestamp),
 * retornando mensagens mais recentes primeiro.
 * 
 * @param {string} conversationId - ID da conversa.
 * @param {string} userId - ID do usuário dono da conversa.
 * @param {Date|string|null} cursor - Timestamp para paginação.
 * @param {number} take - Quantidade máxima de mensagens a retornar (default 20).
 * @returns {Promise<Array>} - Lista paginada de mensagens.
 * @throws {Error} - Se parâmetros inválidos ou sem permissão.
 */
export async function listMessagesByConversationPaginated(conversationId, userId, cursor = null, take = 20) {
  if (!conversationId || !userId) throw new Error('Missing conversationId or userId');

  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, userId },
  });
  if (!conversation) {
    throw new Error('Conversation not found or access denied');
  }

  return prisma.conversationMessage.findMany({
    where: {
      conversationId,
      ...(cursor && { timestamp: { lt: new Date(cursor) } })
    },
    orderBy: { timestamp: 'desc' },
    take: take || 20
  });
}

/**
 * Marca uma mensagem específica como lida, garantindo permissão do usuário.
 * 
 * @param {string} id - ID da mensagem.
 * @param {string} userId - ID do usuário dono da mensagem.
 * @returns {Promise<Object>} - Mensagem atualizada.
 * @throws {Error} - Se mensagem não encontrada ou acesso negado.
 */
export async function markMessageAsRead(id, userId) {
  const message = await prisma.conversationMessage.findUnique({
    where: { id },
    include: { conversation: true }
  });
  if (!message || message.conversation.userId !== userId) {
    throw new Error('Message not found or access denied');
  }
  return prisma.conversationMessage.update({
    where: { id },
    data: { read: true }
  });
}

/**
 * Atualiza dados arbitrários de uma mensagem, incluindo status e wppMessageId,
 * garantindo segurança multi-tenant.
 * 
 * @param {string} id - ID da mensagem.
 * @param {string} userId - ID do usuário dono da mensagem.
 * @param {Object} data - Campos a atualizar (ex: status, wppMessageId, etc).
 * @returns {Promise<Object>} - Mensagem atualizada.
 * @throws {Error} - Se mensagem não encontrada ou acesso negado.
 * 
 * --------------------------------------------------------
 * INCLUSÃO IMPORTANTE:
 * Esta função é usada para atualizar o campo `wppMessageId`,
 * fundamental para sincronização do status da mensagem com WhatsApp.
 * --------------------------------------------------------
 */
export async function updateConversationMessage(id, userId, data) {
  const message = await prisma.conversationMessage.findUnique({
    where: { id },
    include: { conversation: true }
  });
  if (!message || message.conversation.userId !== userId) {
    throw new Error('Message not found or access denied');
  }

  return prisma.conversationMessage.update({
    where: { id },
    data
  });
}

/**
 * Deleta uma mensagem da conversa, garantindo que o usuário tenha permissão.
 * 
 * @param {string} id - ID da mensagem.
 * @param {string} userId - ID do usuário dono da mensagem.
 * @returns {Promise<Object>} - Mensagem deletada.
 * @throws {Error} - Se mensagem não encontrada ou acesso negado.
 */
export async function deleteConversationMessage(id, userId) {
  const message = await prisma.conversationMessage.findUnique({
    where: { id },
    include: { conversation: true }
  });
  if (!message || message.conversation.userId !== userId) {
    throw new Error('Message not found or access denied');
  }
  return prisma.conversationMessage.delete({
    where: { id }
  });
}
