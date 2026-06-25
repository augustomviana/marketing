/**
 * =============================================================================
 * aiConfigRepository.js
 * -----------------------------------------------------------------------------
 * Repositório de Acesso à Configuração de IA
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Centralizar a lógica de consulta ao banco para configurações IA por workspace.
 * - Permitir múltiplos workspaces/configs em padrão SaaS multi-tenant.
 * - Evitar queries duplicadas e acoplamento de acesso ao banco em services.
 * - Fácil de mockar e testar.
 * =============================================================================
 */

import { prisma } from '../prisma.js';

/**
 * Busca a configuração de IA (AI Provider) para um workspace específico.
 *
 * @param {string} workspaceId - ID do workspace (ex: "default", "org123")
 * @returns {Promise<Object|null>} Objeto de configuração (provider, apiKey, enabled, options, etc) ou null se não houver.
 *
 * Detalhes:
 * - Busca SEMPRE pelo workspaceId informado.
 * - Se houver múltiplas configs para o mesmo workspace, retorna a mais recente (`updatedAt DESC`).
 * - O modelo/tabela esperado é `aiConfig` (ajuste se seu schema for diferente).
 * - O retorno inclui todos os campos relevantes para autenticação e controle do provider IA.
 */
export async function getAiConfigFromDB(workspaceId = 'default') {
  // 🔎 Busca pela configuração mais recente para o workspace informado.
  return await prisma.aiConfig.findFirst({
    where: { workspaceId },
    orderBy: { updatedAt: 'desc' },
  });
}

/**
 * Possível extensão futura:
 * - Adicionar funções para criar, atualizar, deletar configs IA.
 * - Auditar alterações de configuração (quem mudou, quando, o quê).
 * - Suportar múltiplos providers/configs ativos.
 */
