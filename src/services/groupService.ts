/**
 * =============================================================================
 * ✅ frontend/src/services/groupService.ts – Serviço REST de Grupos (Frontend)
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Centralizar todas as chamadas HTTP para operações de grupos.
 * - Fornecer métodos robustos para CRUD, importação, exportação, edição em massa
 *   e SINCRONIZAÇÃO em tempo real dos grupos do WhatsApp.
 * - Garantir autenticação JWT e base URL dinâmica via .env.
 * - Padrão profissional, fácil de expandir, debugar e auditar.
 * =============================================================================
 */

import axios from "axios";
import type { Group } from "@/types/Group";

// BASE URL do backend (ajuste seu .env)
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3333";

// Chave única para o token JWT (não mude sem sincronizar backend)
const TOKEN_STORAGE_KEY = "jwtToken";
// Chave única para o sessionId WhatsApp em produção
const SESSION_ID_KEY = "sessionId";

/**
 * Retorna headers de autenticação com JWT salvo no localStorage.
 */
function getAuthHeaders() {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * LISTA todos os grupos do usuário logado.
 */
export async function getGroupsREST(params: any = {}): Promise<Group[]> {
  const res = await axios.get(`${API_BASE_URL}/api/groups`, {
    params,
    headers: getAuthHeaders(),
  });
  if (Array.isArray(res.data.data)) return res.data.data;
  if (Array.isArray(res.data)) return res.data;
  return [];
}

/**
 * CRIA um novo grupo (payload parcial).
 */
export async function createGroupREST(data: Partial<Group>): Promise<Group> {
  const res = await axios.post(`${API_BASE_URL}/api/groups`, data, {
    headers: getAuthHeaders(),
  });
  return res.data.data;
}

/**
 * EDITA um grupo existente (payload parcial).
 */
export async function updateGroupREST(id: string, data: Partial<Group>): Promise<Group> {
  const res = await axios.put(`${API_BASE_URL}/api/groups/${id}`, data, {
    headers: getAuthHeaders(),
  });
  return res.data.data;
}

/**
 * DELETA um grupo pelo id.
 */
export async function deleteGroupREST(id: string): Promise<void> {
  await axios.delete(`${API_BASE_URL}/api/groups/${id}`, {
    headers: getAuthHeaders(),
  });
}

/**
 * IMPORTA grupos em massa (array).
 */
export async function importGroupsREST(groups: Partial<Group>[]): Promise<any> {
  const res = await axios.post(`${API_BASE_URL}/api/groups/import`, { groups }, {
    headers: getAuthHeaders(),
  });
  return res.data;
}

/**
 * EXPORTA grupos como CSV ou JSON (retorna blob pronto para download).
 */
export async function exportGroupsREST(params: any = {}): Promise<Blob> {
  const res = await axios.get(`${API_BASE_URL}/api/groups/export`, {
    params,
    responseType: "blob",
    headers: getAuthHeaders(),
  });
  return res.data;
}

/**
 * EDITA EM MASSA grupos (bulk update).
 */
export async function bulkUpdateGroupsREST(groupIds: string[], updates: any): Promise<any> {
  const res = await axios.patch(`${API_BASE_URL}/api/groups/bulk-update`, { groupIds, updates }, {
    headers: getAuthHeaders(),
  });
  return res.data;
}

/**
 * SINCRONIZA grupos via WhatsApp para o backend.
 * 
 * - Deve SEMPRE enviar o sessionId correto (obrigatório).
 * - O sessionId é lido do argumento OU do localStorage (chave "sessionId").
 * - Se ausente, lança erro e não faz requisição "cega".
 */
export async function syncGroupsFromWhatsapp(sessionId?: string): Promise<any> {
  // Use sempre a chave única padronizada (SESSION_ID_KEY)
  const session = sessionId || localStorage.getItem(SESSION_ID_KEY);
  if (!session) throw new Error("sessionId obrigatório para sincronização");
  const payload = { sessionId: session };
  const res = await axios.post(`${API_BASE_URL}/api/groups/sync-whatsapp`, payload, {
    headers: getAuthHeaders(),
  });
  return res.data;
}
