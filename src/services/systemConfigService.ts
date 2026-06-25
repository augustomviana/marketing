/**
 * frontend/src/services/systemConfigService.ts
 * ----------------------------------------------------------------------------
 * Serviço de acesso REST para Configurações do Sistema.
 *
 * Objetivo:
 * - Carregar todas as configurações atuais do backend.
 * - Atualizar ou criar uma configuração específica.
 *
 * Requisitos:
 * - Requer token JWT válido (Authorization).
 * - Usa base URL do .env.
 *
 * Observação:
 * - Tipagem TypeScript para contratos de dados.
 * ----------------------------------------------------------------------------
 */

import axios from 'axios';

// ----------------------------------------------------------------------------
// ✅ Base URL da API REST
// - Padrão: variável de ambiente
// ----------------------------------------------------------------------------
const BASE_API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3333';

// ----------------------------------------------------------------------------
// ✅ Tipo de objeto retornado no GET
// Exemplo: { timeout: "300", logLevel: "Info" }
// ----------------------------------------------------------------------------
export type SystemConfigMap = Record<string, string>;

// ----------------------------------------------------------------------------
// ✅ Tipo de objeto retornado no PUT
// Exemplo: { key: "timeout", value: "300", updatedAt: "..." }
// ----------------------------------------------------------------------------
export interface SystemConfigItem {
  key: string;
  value: string;
  updatedAt: string;
}

// ----------------------------------------------------------------------------
// ✅ Função: GET /api/system-config
// - Retorna TODAS as configs como map key-value.
// ----------------------------------------------------------------------------
export async function getSystemConfig(token: string): Promise<SystemConfigMap> {
  const response = await axios.get(`${BASE_API}/api/system-config`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  if (!response.data?.success) {
    throw new Error('Erro ao carregar configurações do sistema');
  }

  return response.data.data;
}

// ----------------------------------------------------------------------------
// ✅ Função: PUT /api/system-config/:key
// - Atualiza/cria uma configuração específica.
// ----------------------------------------------------------------------------
export async function updateSystemConfig(
  key: string,
  value: string,
  token: string
): Promise<SystemConfigItem> {
  const response = await axios.put(`${BASE_API}/api/system-config/${key}`, { value }, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  if (!response.data?.success) {
    throw new Error('Erro ao salvar configuração');
  }

  return response.data.data;
}
