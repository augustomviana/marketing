/**
 * =============================================================================
 * backend/src/middlewares/checkModuleEnabled.js
 * -----------------------------------------------------------------------------
 * Middleware para bloquear o acesso a rotas de módulos desabilitados para o cliente.
 *
 * - Lê o workspaceId do usuário autenticado (req.user.workspaceId)
 * - Lê o nome do módulo (moduleName) passado na configuração da rota
 * - Verifica no banco se o módulo está habilitado via clientModuleService
 * - Se desabilitado, retorna 403; senão, permite o acesso
 *
 * Uso na rota:
 *   router.use(checkModuleEnabled("NOME_MODULO"))
 * =============================================================================
 */

import { getEnabledModules } from "../services/clientModuleService.js";

/**
 * Retorna um middleware para verificar se o módulo está habilitado para o workspace.
 * @param {string} moduleName - Nome do módulo a verificar (ex: "kanban", "extractor", "campaigns")
 */
export function checkModuleEnabled(moduleName) {
  return async function (req, res, next) {
    try {
      const user = req.user;
      const workspaceId = user.workspaceId;
      if (!workspaceId) {
        return res.status(400).json({ error: "workspaceId não encontrado no token." });
      }

      const enabledModules = await getEnabledModules(workspaceId);
      // Se não existir registro no banco, considera habilitado por padrão.
      if (enabledModules[moduleName] === false) {
        return res.status(403).json({ error: `O módulo '${moduleName}' está desabilitado para este workspace.` });
      }
      next();
    } catch (err) {
      console.error("[checkModuleEnabled]", err);
      return res.status(500).json({ error: "Erro ao verificar módulos habilitados." });
    }
  };
}
