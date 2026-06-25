/**
 * =============================================================================
 * backend/src/controllers/clientModuleController.js
 * -----------------------------------------------------------------------------
 * Controller para gerenciamento dos módulos habilitados por workspace/cliente.
 *
 * Objetivo:
 * - Listar e atualizar módulos ativos do workspace autenticado.
 * - NÃO quebra módulos legados; integra-se ao padrão REST.
 * =============================================================================
 */

import * as clientModuleService from '../services/clientModuleService.js';

/**
 * GET /api/client-modules
 * --------------------------------------------------------------------------
 * Retorna todos os módulos configurados para o workspace atual.
 * Exemplo de resposta: { "conversas": true, "campanhas": false, ... }
 */
export async function listarModulos(req, res) {
  try {
    const workspaceId = req.user?.workspaceId;
    if (!workspaceId) {
      return res.status(400).json({ error: 'workspaceId não encontrado no token' });
    }
    const modules = await clientModuleService.getEnabledModules(workspaceId);
    res.json(modules);
  } catch (error) {
    console.error('❌ Erro ao listar módulos do cliente:', error);
    res.status(500).json({ error: 'Erro interno ao listar módulos' });
  }
}

/**
 * PUT /api/client-modules/:moduleName
 * --------------------------------------------------------------------------
 * Ativa/desativa (enabled = true/false) um módulo para o workspace atual.
 * Body esperado: { enabled: true/false }
 */
export async function atualizarModulo(req, res) {
  try {
    const workspaceId = req.user?.workspaceId;
    const { moduleName } = req.params;
    const { enabled } = req.body;

    if (!workspaceId || typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'workspaceId ou enabled inválido' });
    }
    await clientModuleService.setModuleEnabled(workspaceId, moduleName, enabled);
    res.json({ success: true });
  } catch (error) {
    console.error('❌ Erro ao atualizar módulo do cliente:', error);
    res.status(500).json({ error: 'Erro interno ao atualizar módulo' });
  }
}
