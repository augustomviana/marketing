/**
 * =============================================================================
 * backend/src/services/clientModuleService.js
 * -----------------------------------------------------------------------------
 * Serviço central de gerenciamento de módulos habilitados por cliente/workspace.
 *
 * Objetivo:
 * - Permitir habilitar/desabilitar módulos por cliente (multi-tenant).
 * - Prover funções para consultar e alterar o status de módulos por workspace.
 * - Utiliza a tabela ClientModuleConfig (Prisma) — migração obrigatória!
 * 
 * 🔒 NÃO quebra legado. Não interfere em User, Auth, etc.
 * =============================================================================
 */

import { prisma } from '../prisma.js';

/**
 * Busca todos os módulos configurados para um workspace/cliente.
 * @param {string} workspaceId - ID do workspace/cliente.
 * @returns {Promise<Object>} - Objeto no formato { [moduleName]: enabled }
 */
export async function getEnabledModules(workspaceId) {
  // Consulta todas as configurações existentes para este workspace
  const configs = await prisma.clientModuleConfig.findMany({
    where: { workspaceId },
  });
  // Monta objeto chave-valor para consumo direto no frontend/backend
  const modules = {};
  for (const conf of configs) {
    modules[conf.moduleName] = conf.enabled;
  }
  return modules;
}

/**
 * Ativa, desativa ou cria configuração de módulo para o workspace/cliente.
 * @param {string} workspaceId - ID do workspace/cliente.
 * @param {string} moduleName - Nome do módulo (string única).
 * @param {boolean} enabled - Habilita (true) ou desabilita (false) o módulo.
 * @returns {Promise<void>}
 */
export async function setModuleEnabled(workspaceId, moduleName, enabled) {
  // Upsert: se já existir atualiza, se não existir cria.
  await prisma.clientModuleConfig.upsert({
    where: {
      workspaceId_moduleName: { workspaceId, moduleName },
    },
    update: { enabled },
    create: { workspaceId, moduleName, enabled },
  });
}
