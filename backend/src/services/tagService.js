//backend/src/services/tagService.js

import { prisma } from '../prisma.js';


/**
 * Lista todas as tags do usuário
 * @param {string} userId
 */
export async function listUserTags(userId) {
  return prisma.tag.findMany({
    where: {
      // futuramente podemos filtrar por userId se o modelo tiver relação
    }
  });
}

/**
 * Cria uma nova tag
 * @param {string} userId
 * @param {string} label
 */
export async function createUserTag(userId, label) {
  return prisma.tag.create({
    data: {
      label
    }
  });
}

/**
 * Deleta uma tag
 * @param {string} userId
 * @param {string} tagId
 */
export async function deleteUserTag(userId, tagId) {
  return prisma.tag.delete({
    where: { id: tagId }
  });
}

