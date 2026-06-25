/**
 * ==============================================================================
 * backend/src/routes/kanbanRoutes.js
 * ------------------------------------------------------------------------------
 * Rotas REST para o Kanban genérico, protegidas por autenticação e controle
 * granular de permissão de módulo ("kanban") via middleware modulePermissionGuard.
 * ==============================================================================
 */

import express from 'express';
import * as controller from '../controllers/kanbanController.js';
import { authenticate } from '../middlewares/authMiddleware.js'; // JWT obrigatório
import { modulePermissionGuard } from '../middlewares/modulePermissionGuard.js'; // Checagem de permissão do módulo

const router = express.Router();

// Todas as rotas exigem usuário autenticado
router.use(authenticate);

// Todas as rotas exigem permissão explícita do módulo "kanban" (exceto se role=ADMIN)
router.use(modulePermissionGuard('kanban'));

/**
 * Listar cards do Kanban
 * GET /api/kanban/
 */
router.get('/', controller.listCards);

/**
 * Criar novo card
 * POST /api/kanban/
 */
router.post('/', controller.createCard);

/**
 * Atualizar card
 * PATCH /api/kanban/:id
 */
router.patch('/:id', controller.updateCard);

/**
 * Deletar card
 * DELETE /api/kanban/:id
 */
router.delete('/:id', controller.deleteCard);

export default router;
