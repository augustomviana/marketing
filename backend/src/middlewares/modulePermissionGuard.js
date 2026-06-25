/**
 * =============================================================================
 * ✅ backend/src/middlewares/modulePermissionGuard.js – Middleware Universal de Permissão por Módulo
 * -----------------------------------------------------------------------------
 * OBJETIVO:
 * - Bloquear acesso a rotas REST de módulos sensíveis (campanhas, kanban, etc.)
 *   para roles que NÃO possuem permissão explícita.
 * - Respeita tabela RoleModulePermission: permite granularidade (por módulo/role/workspace).
 * - Garante compliance e segurança no padrão enterprise/SaaS multi-tenant.
 * - Permite que o frontend oculte menus, mas o backend bloqueia realmente o acesso.
 * - ADMIN sempre tem acesso total, independente de feature flags (prática de mercado).
 * USO:
 *   router.get("/api/campaigns", authenticate, modulePermissionGuard("campaigns"), controller.list);
 * =============================================================================
 */

import { prisma } from "../prisma.js";

/**
 * Factory de middleware de permissão.
 * @param {string} moduleName – Chave do módulo (ex: "kanban", "campaigns", "chatbot", etc).
 * @returns {Function} Middleware Express que libera ou bloqueia acesso.
 */
export function modulePermissionGuard(moduleName) {
  return async (req, res, next) => {
    // -----------------------------------------------------------
    // 1. Validação básica: usuário autenticado e workspaceId válido.
    // -----------------------------------------------------------
    const user = req.user;
    const workspaceId = user?.workspaceId;
    if (!user || !workspaceId) {
      return res.status(401).json({ error: "Usuário ou workspaceId não identificado." });
    }

    // -----------------------------------------------------------
    // 2. Recupera o registro do membro (pode ser necessário usar userId → member)
    // -----------------------------------------------------------
    // OBS: Dependendo do seu fluxo, você pode já ter o memberId em req.user.memberId.
    const member = await prisma.member.findUnique({
      where: { userId: user.id },
    });
    if (!member) {
      return res.status(403).json({ error: "Membro não encontrado." });
    }

    // -----------------------------------------------------------
    // 3. ADMIN SEMPRE TEM ACESSO TOTAL – Padrão de governança SaaS
    // -----------------------------------------------------------
    if (member.role === "ADMIN") {
      return next();
    }

    // -----------------------------------------------------------
    // 4. Busca permissão explícita na RoleModulePermission (no escopo do workspace)
    // -----------------------------------------------------------
    const permission = await prisma.roleModulePermission.findUnique({
      where: {
        workspaceId_role_moduleName: {
          workspaceId,
          role: member.role,
          moduleName,
        },
      },
    });

    if (permission && permission.enabled) {
      // Permissão concedida
      return next();
    }

    // -----------------------------------------------------------
    // 5. Bloqueia acesso se não há permissão (ou módulo desativado para a role)
    // -----------------------------------------------------------
    return res.status(403).json({
      error: "Acesso negado ao módulo solicitado. Contate o administrador para solicitar permissão.",
    });
  };
}
/*
Aplicar o middleware nas rotas de cada módulo
Exemplo em um controller de campanhas:

js
Copy
Edit
import { modulePermissionGuard } from "../middlewares/modulePermissionGuard.js";

router.get(
  "/api/campaigns",
  authenticate,
  modulePermissionGuard("campaigns"), // <- Protege toda a API
  campaignController.listCampaigns
);

*/