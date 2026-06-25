/**
 * =====================================================================
 * ✅ backend/src/services/roleModulePermissionService.js
 * ---------------------------------------------------------------------
 * Service central de permissões de módulos por função (role) do membro.
 * - Permite configurar quais módulos cada role (ADMIN, EDITOR, VIEWER)
 *   terá acesso por workspace.
 * - Facilita manutenção, testes, evolução e integração com auditoria.
 * =====================================================================
 */

import { prisma } from "../prisma.js";

/**
 * ==============================================================================
 * NOVO PADRÃO: Sempre retorna array de objetos completos, nunca objeto chave-valor.
 * Alinha ao esperado pelo frontend e por boas práticas REST.
 * Cada item do array: { id, workspaceId, role, moduleName, enabled, updatedAt, createdAt }
 * ------------------------------------------------------------------------------
 * Legado: se algum consumidor interno precisar do formato antigo ({ moduleName: enabled, ... }),
 * use função auxiliar de transformação fora deste service.
 * ==============================================================================
 */
export async function getPermissionsByRole(workspaceId, role) {
  // Busca todas permissões persistidas para a role do workspace.
  const rows = await prisma.roleModulePermission.findMany({
    where: { workspaceId, role },
    // Retorna todos os campos: padrão REST moderno
    select: {
      id: true,
      workspaceId: true,
      role: true,
      moduleName: true,
      enabled: true,
      updatedAt: true,
      createdAt: true,
    },
  });
  // NOVO: Retorna array de objetos, nunca objeto chave-valor!
  return rows;
}

/**
 * Atualiza (ou cria) permissão de um módulo para uma role.
 * Cria caso não exista; atualiza se já existir.
 * Retorna o registro completo após alteração.
 */
export async function setPermission(workspaceId, role, moduleName, enabled) {
  const result = await prisma.roleModulePermission.upsert({
    where: { workspaceId_role_moduleName: { workspaceId, role, moduleName } },
    create: { workspaceId, role, moduleName, enabled },
    update: { enabled },
  });
  // Retorna objeto completo, não só enabled
  return result;
}

/**
 * Obtém as permissões efetivas para um membro.
 * Consulta a role do membro e retorna todos os módulos habilitados.
 * Útil para construir sidebar/menu dinâmico por membro.
 * NOVO: Retorna array de objetos completos.
 */
export async function getEffectivePermissionsForMember(memberId) {
  // Descobre role e workspaceId do membro
  const member = await prisma.member.findUnique({
    where: { id: memberId },
    select: { role: true, user: { select: { workspaceId: true } } },
  });
  if (!member || !member.user?.workspaceId) {
    throw new Error("Membro ou workspaceId não encontrado");
  }
  const { role, user: { workspaceId } } = member;
  // Sempre retorna array de objetos completos
  return getPermissionsByRole(workspaceId, role);
}

// =====================================================================
// ATENÇÃO (LEGADO):
// Caso exista código legado que espera { moduleName: enabled, ... }
// crie um adaptador fora deste service para transformar o array.
// =====================================================================
