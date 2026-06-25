// frontend/src/services/roleModulePermissionApiService.ts

/**
 * =============================================================================
 * ✅ Service API: RoleModulePermission (Permissões de Módulo por Papel/Função)
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Centralizar as chamadas REST relacionadas às permissões de módulos por role.
 * - Permite buscar e editar os módulos habilitados por função (ADMIN, EDITOR, VIEWER) do workspace.
 * - Utiliza Axios global do projeto para manter padrão de autenticação, baseURL, etc.
 * =============================================================================
 */

import api from "./api";

// Interfaces para tipagem das permissões de módulo por papel
export interface RoleModulePermission {
  id: string;
  workspaceId: string;
  role: "ADMIN" | "EDITOR" | "VIEWER";
  moduleName: string;
  enabled: boolean;
  updatedAt: string;
  createdAt: string;
}

/**
 * =============================================================================
 * ✅ Busca todas as permissões de módulos para determinado role (função) do workspace atual.
 * -----------------------------------------------------------------------------
 * Alinhado com o backend, utiliza:
 * GET /api/role-module-permissions/:role
 * Exemplo:
 * getPermissionsByRole("ADMIN")
 * -----------------------------------------------------------------------------
 */
export async function getPermissionsByRole(role: "ADMIN" | "EDITOR" | "VIEWER") {
  /**
   * ===========================================================================
   * 💡 ATUALIZAÇÃO DE SEGURANÇA APLICADA
   * ---------------------------------------------------------------------------
   * A versão anterior causava um erro "TypeError" se a API não retornasse
   * um array. Esta versão é mais robusta:
   * 1. Verifica se a resposta da API contém um array na propriedade `permissions`.
   * 2. Verifica se a resposta da API é diretamente um array.
   * 3. Se nenhuma das condições for atendida, retorna um array vazio `[]`
   * para garantir que o restante do código nunca quebre.
   * ===========================================================================
   */
  try {
    const res = await api.get(`/api/role-module-permissions/${role}`);
    
    // Cenário 1: Backend retorna { success: true, permissions: [...] }
    if (res.data && Array.isArray(res.data.permissions)) {
      return res.data.permissions as RoleModulePermission[];
    }
    
    // Cenário 2: Backend retorna o array diretamente [...]
    if (Array.isArray(res.data)) {
      return res.data as RoleModulePermission[];
    }
    
    // Fallback de segurança: retorna array vazio se a resposta for inesperada
    console.warn("API de getPermissionsByRole retornou formato inesperado:", res.data);
    return [];
  } catch (error) {
    console.error("Erro ao buscar permissões por role:", error);
    // Em caso de erro na requisição, também retorna um array vazio para proteger o frontend.
    return [];
  }
}

/**
 * =============================================================================
 * ✅ Atualiza (ativa/desativa) um módulo para determinado role do workspace atual.
 * -----------------------------------------------------------------------------
 * Alinhado com o backend, utiliza:
 * PUT /api/role-module-permissions/:role/:moduleName
 * Payload: { enabled: true|false }
 * -----------------------------------------------------------------------------
 */
export async function setPermission(
  role: "ADMIN" | "EDITOR" | "VIEWER",
  moduleName: string,
  enabled: boolean
) {
  // ✅ CORREÇÃO: Adicionado o prefixo /api para alinhar com o backend.
  const res = await api.put(`/api/role-module-permissions/${role}/${moduleName}`, { enabled });
  return res.data.success === true;
}

/**
 * =============================================================================
 * ✅ (Opcional) Busca as permissões efetivas para um membro (pelo papel)
 * -----------------------------------------------------------------------------
 * Exemplo de uso: saber se o membro pode acessar "kanban", "chatbot", etc
 * GET /api/role-module-permissions/member/:memberId
 * -----------------------------------------------------------------------------
 */
export async function getEffectivePermissionsForMember(memberId: string) {
  // ✅ CORREÇÃO: Adicionado o prefixo /api para alinhar com o backend.
  const res = await api.get(`/api/role-module-permissions/member/${memberId}`);
  // Backend retorna { success: true, permissions: { kanban: true, ... } }
  return res.data.permissions as { [moduleName: string]: boolean };
}