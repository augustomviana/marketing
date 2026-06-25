/**
 * ====================================================================
 * ✅ backend/src/services/integrationService.js
 * --------------------------------------------------------------------
 * Serviço responsável pela lógica de negócio para o modelo Integration.
 *
 * Funções:
 * - listAll: retorna todas as integrações cadastradas.
 * - getById: busca uma integração pelo ID.
 * - create: cria uma nova integração.
 * - update: atualiza uma integração existente.
 * - remove: deleta uma integração pelo ID.
 *
 * Usa Prisma Client para acesso ao banco.
 * ====================================================================
 */

import { prisma } from '../prisma.js';

/**
 * Retorna todas as integrações cadastradas no banco.
 * @returns {Promise<Integration[]>} Lista de integrações.
 */
export async function listAll() {
  return prisma.integration.findMany({
    orderBy: { createdAt: 'desc' }
  });
}

/**
 * Busca uma integração pelo ID.
 * @param {string} id - ID da integração.
 * @returns {Promise<Integration|null>} Integração ou null se não existir.
 */
export async function getById(id) {
  return prisma.integration.findUnique({
    where: { id }
  });
}

/**
 * Cria uma nova integração com os dados fornecidos.
 * @param {Object} data - Dados da integração.
 * @param {string} data.name - Nome da integração.
 * @param {string} [data.description] - Descrição opcional.
 * @param {string} data.type - Tipo da integração.
 * @param {string} data.url - Endpoint da integração.
 * @param {string} [data.apiKey] - Chave API opcional.
 * @param {string} data.httpMethod - Método HTTP usado.
 * @param {boolean} [data.enabled=true] - Flag de ativação.
 * @returns {Promise<Integration>} Integração criada.
 */
export async function create(data) {
  return prisma.integration.create({
    data
  });
}

/**
 * Atualiza uma integração existente.
 * @param {string} id - ID da integração a atualizar.
 * @param {Object} data - Dados para atualização.
 * @returns {Promise<Integration>} Integração atualizada.
 */
export async function update(id, data) {
  return prisma.integration.update({
    where: { id },
    data
  });
}

/**
 * Remove uma integração pelo ID.
 * @param {string} id - ID da integração a remover.
 * @returns {Promise<Integration>} Integração removida.
 */
export async function remove(id) {
  return prisma.integration.delete({
    where: { id }
  });
}
