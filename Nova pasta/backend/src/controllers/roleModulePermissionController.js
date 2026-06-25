// backend/src/controllers/roleModulePermissionController.js

/**
 * ==========================================================================
 * ✅ roleModulePermissionController.js
 * --------------------------------------------------------------------------
 * Controller REST para gerenciar permissões de módulos por função (role)
 * de membro no workspace. Permite ao admin configurar quais roles (ADMIN,
 * EDITOR, VIEWER, etc) têm acesso a quais módulos. Seguro e auditável.
 * ==========================================================================
 */

import * as roleModulePermissionService from "../services/roleModulePermissionService.js";
// === INCLUSÃO NOVA: Importa o Prisma Client para checagem direta do Member ===
import { prisma } from "../prisma.js"; // NOVO: Certifique-se de ter esse import.

/**
 * ==========================================================================
 * GET /api/role-module-permissions/:role
 * --------------------------------------------------------------------------
 * Retorna todas permissões de módulos para a role no workspace atual.
 * Alinha SEMPRE para resposta em array de objetos completos:
 * [
 *   { id, workspaceId, role, moduleName, enabled, updatedAt, createdAt },
 *   ...
 * ]
 * ==========================================================================
 */
export async function getPermissionsByRole(req, res) {
  try {
    const { role } = req.params;
    const workspaceId = req.user.workspaceId; // Assumindo que user foi autenticado e workspaceId resolvido

    if (!role || !workspaceId) {
      return res.status(400).json({ error: "Role ou workspaceId ausente." });
    }

    // Service sempre retorna array de objetos completos, nunca objeto chave-valor
    const permissions = await roleModulePermissionService.getPermissionsByRole(workspaceId, role);

    // Garantia: nunca retorna objeto chave-valor; SEMPRE retorna array
    if (!Array.isArray(permissions)) {
      // Faz fallback defensivo se o service retornar errado (protege contra implementações antigas)
      console.warn("[roleModulePermissionController] Permissões não estão em array, convertendo...");
      if (permissions && typeof permissions === "object") {
        // Converte { kanban: true } em [{ moduleName: 'kanban', enabled: true }]
        const array = Object.keys(permissions).map(key => ({
          moduleName: key,
          enabled: permissions[key]
        }));
        return res.json({ success: true, permissions: array });
      }
      return res.json({ success: true, permissions: [] });
    }

    return res.json({ success: true, permissions });
  } catch (err) {
    console.error("[roleModulePermissionController] getPermissionsByRole", err);
    return res.status(500).json({ error: "Erro ao buscar permissões de módulos." });
  }
}

/**
 * ==========================================================================
 * PUT /api/role-module-permissions/:role/:moduleName
 * --------------------------------------------------------------------------
 * Atualiza permissão (enabled) de um módulo para a role no workspace atual.
 * Ex: PUT /api/role-module-permissions/EDITOR/kanban { enabled: true }
 * ==========================================================================
 */
export async function setPermission(req, res) {
  try {
    const { role, moduleName } = req.params;
    const { enabled } = req.body;
    const workspaceId = req.user.workspaceId;

    if (!role || !moduleName || typeof enabled !== "boolean" || !workspaceId) {
      return res.status(400).json({ error: "Parâmetros inválidos." });
    }

    const result = await roleModulePermissionService.setPermission(
      workspaceId,
      role,
      moduleName,
      enabled
    );
    return res.json({ success: true, updated: result });
  } catch (err) {
    console.error("[roleModulePermissionController] setPermission", err);
    return res.status(500).json({ error: "Erro ao atualizar permissão de módulo." });
  }
}

/**
 * ==========================================================================
 * GET /api/role-module-permissions/member/:memberId
 * --------------------------------------------------------------------------
 * Retorna permissões efetivas do membro (baseado em sua role).
 * --------------------------------------------------------------------------
 * 🔥 NOVO: Agora retorna 404 amigável se o memberId não existir no banco.
 * ==========================================================================
 */
export async function getEffectivePermissionsForMember(req, res) {
  try {
    const { memberId } = req.params;

    if (!memberId) {
      return res.status(400).json({ error: "memberId ausente." });
    }

    // === INCLUSÃO CRÍTICA: Checa existência do Member ===
    // Evita que userId inválido cause erro 500 e entrega erro RESTful padrão
    const member = await prisma.member.findUnique({
      where: { id: memberId }
    });
    if (!member) {
      // === NOVO: Retorna 404 explícito, mensagem amigável ===
      return res.status(404).json({
        error: "Membro não encontrado. O memberId informado é inválido ou não existe."
      });
    }
    // === FIM INCLUSÃO CRÍTICA ===

    const permissions = await roleModulePermissionService.getEffectivePermissionsForMember(memberId);
    return res.json({ success: true, permissions });
  } catch (err) {
    console.error("[roleModulePermissionController] getEffectivePermissionsForMember", err);
    return res.status(500).json({ error: "Erro ao buscar permissões do membro." });
  }
}
