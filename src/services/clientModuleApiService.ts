/**
 * frontend/src/services/-clientModuleApiService.ts
 * =============================================================================
 * Serviço responsável por consumir a API REST de gerenciamento de módulos ativos
 * para o workspace/cliente atual (Feature Flags).
 * ---------------------------------------------------------------------------
 * Objetivo:
 * - Recuperar e atualizar a lista de módulos habilitados/desabilitados
 * - Fornecer funções para consumir no contexto global e páginas de configuração
 * ---------------------------------------------------------------------------
 * Uso:
 *   import * as clientModuleApi from '@/services/clientModuleApiService';
 *   const modules = await clientModuleApi.getEnabledModules();
 *   await clientModuleApi.setModuleEnabled('kanban', false);
 * =============================================================================
 */

import api from './api'; // Assumindo Axios customizado já configurado (com JWT, baseURL, etc.)

/**
 * GET /api/client-modules
 * Busca todos os módulos e o status habilitado/desabilitado.
 * Retorna objeto no formato: { [moduleName]: boolean }
 */
export async function getEnabledModules(): Promise<Record<string, boolean>> {
  const res = await api.get('/api/client-modules');
  return res.data;
}

/**
 * PUT /api/client-modules/:moduleName
 * Atualiza (ativa/desativa) um módulo específico.
 * @param {string} moduleName - Nome do módulo (ex: "kanban", "campaigns")
 * @param {boolean} enabled - True para ativar, False para desativar
 */
export async function setModuleEnabled(moduleName: string, enabled: boolean): Promise<any> {
  const res = await api.put(`/client-modules/${moduleName}`, { enabled });
  return res.data;
}
