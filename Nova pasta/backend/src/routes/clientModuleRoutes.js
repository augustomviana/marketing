/**
 * =============================================================================
 * backend/src/routes/clientModuleRoutes.js
 * -----------------------------------------------------------------------------
 * Rotas REST para gerenciamento dos módulos ativos por workspace/cliente.
 *
 * GET  /api/client-modules        → Lista todos os módulos habilitados/desabilitados
 * PUT  /api/client-modules/:moduleName  → Ativa/desativa um módulo
 *
 * Obs: Protegido por autenticação JWT. O workspaceId é lido do token.
 * =============================================================================
 */
import express from "express";
import { listarModulos, atualizarModulo } from "../controllers/clientModuleController.js";
import { authenticate } from "../middlewares/authMiddleware.js";

const router = express.Router();

// Todas as rotas protegidas (usuário precisa estar autenticado)
router.use(authenticate);

// Lista todos os módulos e status do workspace autenticado
router.get("/", listarModulos);

// Atualiza o status de um módulo (ativar/desativar)
router.put("/:moduleName", atualizarModulo);

export default router;
