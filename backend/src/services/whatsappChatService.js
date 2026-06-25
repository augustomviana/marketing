// backend/src/services/whatsappChatService.js

import { prisma } from '../prisma.js';

function TRACE(...args) {
  console.log('[TRACE:whatsappChatService]', ...args);
}
function log(...args) {
  console.log('[WhatsappChatService]', ...args);
}
function warn(...args) {
  console.warn('[WhatsappChatService]', ...args);
}
function error(...args) {
  console.error('[WhatsappChatService]', ...args);
}

/**
 * Cria ou atualiza uma conversa (chat) com chave composta userId+contactNumber
 * @param {string} userId - Sempre ID do User!
 * @param {string} contactNumber - Número do contato no formato completo (sem @c.us)
 * @param {object} data - Dados para atualizar/criar
 */
export async function createOrUpdateChat(userId, contactNumber, data) {
  TRACE('createOrUpdateChat chamado', { userId, contactNumber, data });

  if (!userId || !contactNumber) {
    throw new Error('Missing required fields: userId or contactNumber');
  }

  return prisma.conversation.upsert({
    where: {
      userId_contactNumber: {
        userId: userId,
        contactNumber: contactNumber,
      },
    },
    create: {
      userId: userId,
      contactNumber: contactNumber,
      contactName: data.contactName ?? null,
      lastMessage: data.lastMessage ?? null,
      lastTimestamp: data.lastTimestamp ?? null,
      unreadCount: data.unreadCount ?? 0,
    },
    update: {
      contactName: data.contactName ?? null,
      lastMessage: data.lastMessage ?? null,
      lastTimestamp: data.lastTimestamp ?? null,
      unreadCount: data.unreadCount ?? 0,
      updatedAt: new Date(),
    },
  });
}

/**
 * Lista todos os chats de um usuário
 * @param {string} userId
 */
export async function listChatsByUserId(userId) {
  TRACE('listChatsByUserId chamado', { userId });

  if (!userId) throw new Error('Missing userId');

  return prisma.conversation.findMany({
    where: { userId: userId },
    orderBy: { updatedAt: 'desc' },
  });
}

/**
 * Busca uma conversa específica por userId e contactNumber
 * @param {string} userId
 * @param {string} contactNumber
 */
export async function getChatById(userId, contactNumber) {
  TRACE('getChatById chamado', { userId, contactNumber });

  if (!userId || !contactNumber) {
    throw new Error('Missing required fields: userId or contactNumber');
  }

  return prisma.conversation.findUnique({
    where: {
      userId_contactNumber: {
        userId: userId,
        contactNumber: contactNumber,
      },
    },
  });
}

/**
 * Deleta uma conversa específica
 * @param {string} userId
 * @param {string} contactNumber
 */
export async function deleteChat(userId, contactNumber) {
  TRACE('deleteChat chamado', { userId, contactNumber });

  if (!userId || !contactNumber) {
    throw new Error('Missing required fields: userId or contactNumber');
  }

  return prisma.conversation.delete({
    where: {
      userId_contactNumber: {
        userId: userId,
        contactNumber: contactNumber,
      },
    },
  });
}
