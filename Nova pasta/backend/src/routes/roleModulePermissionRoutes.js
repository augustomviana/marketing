//backend/src/routes/roleModulePermissionRoutes.js

/**
 * ============================================================================
 * ✅ Rotas para Permissões de Módulos por Função (Role)
 * ----------------------------------------------------------------------------
 * - Permite ao admin configurar acesso de funções (ADMIN, EDITOR, VIEWER)
 *   a módulos do sistema (feature flags granulares).
 * - Exemplo de uso:
 *     GET    /api/role-module-permissions/EDITOR
 *     PUT    /api/role-module-permissions/EDITOR/kanban
 *     GET    /api/role-module-permissions/member/:memberId
 * ============================================================================
 */

import express from "express";
import * as roleModulePermissionController from "../controllers/roleModulePermissionController.js";
import { authenticate } from "../middlewares/authMiddleware.js"; // JWT obrigatório

const router = express.Router();

// 🔒 Todas rotas protegidas por autenticação JWT
router.use(authenticate);

// Listar permissões da role no workspace
router.get("/:role", roleModulePermissionController.getPermissionsByRole);

// Atualizar permissão de módulo para role
router.put("/:role/:moduleName", roleModulePermissionController.setPermission);

// Buscar permissões efetivas de um membro
router.get("/member/:memberId", roleModulePermissionController.getEffectivePermissionsForMember);

export default router;
