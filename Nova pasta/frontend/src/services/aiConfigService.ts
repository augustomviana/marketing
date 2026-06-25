// frontend/src/services/aiConfigService.ts

/**
 * =============================================================================
 * Serviço para consumir o endpoint de Configuração de IA (/api/ai-config)
 * -----------------------------------------------------------------------------
 * OBJETIVOS:
 * - Desacoplar lógica de fetch da UI, fornecendo funções reutilizáveis.
 * - Centralizar tratamento de erros e parsing de JSON.
 * - Exportar o tipo AIConfig para tipagem centralizada.
 *
 * ENDPOINTS:
 * GET   /api/ai-config   -> { success: boolean, data: AIConfig, error?: string }
 * PATCH /api/ai-config   -> { success: boolean, data: AIConfig, error?: string }
 *
 * DEPENDÊNCIAS:
 * - getToken() para obter o JWT do usuário autenticado
 * =============================================================================
 */

import { getToken } from './authFrontendService';

/**
 * Representa a configuração de IA armazenada no backend
 */
export interface AIConfig {
  id: string;
  workspaceId: string;
  provider: string;
  apiKey: string;
  enabled: boolean;
  options: Record<string, any>;
}

/**
 * Obtém a configuração atual de IA para o workspace logado
 * @returns {Promise<AIConfig>} Objeto de configuração completo
 * @throws erro em caso de falha de rede ou resposta com success=false
 */
export async function getAiConfig(): Promise<AIConfig> {
  const token = getToken();
  const res = await fetch('/api/ai-config', {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const json = await res.json();
  if (!json.success) {
    throw new Error(json.error || 'Falha ao buscar configuração de IA.');
  }

  return json.data as AIConfig;
}

/**
 * Atualiza a configuração de IA no backend
 * @param configParcial - campos para PATCH (deve incluir id)
 * @returns {Promise<AIConfig>} Objeto atualizado retornado pelo servidor
 * @throws erro em caso de falha de rede ou resposta com success=false
 */
export async function updateAiConfig(configParcial: {
  id: string;
  provider: string;
  apiKey: string;
  enabled: boolean;
  options: Record<string, any>;
}): Promise<AIConfig> {
  const token = getToken();
  const res = await fetch('/api/ai-config', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(configParcial)
  });

  const json = await res.json();
  if (!json.success) {
    throw new Error(json.error || 'Falha ao atualizar configuração de IA.');
  }

  return json.data as AIConfig;
}
