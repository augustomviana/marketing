/**
 * backend/src/routes/autoRepliesRoutes.js
 * ---------------------------------------------------------------
 * Rotas REST para gerenciamento de Respostas Automáticas (Chatbot)
 * - GET    /api/auto-replies        → Lista todas as respostas automáticas
 * - POST   /api/auto-replies        → Cria uma nova resposta automática
 * - PATCH  /api/auto-replies/:id    → Atualiza resposta automática por ID
 * - DELETE /api/auto-replies/:id    → Exclui resposta automática por ID
 * 
 * Todas as rotas são protegidas pelo middleware de autenticação JWT.
 * ---------------------------------------------------------------
 */

import express from 'express';

// 🔐 Middleware de autenticação JWT
import { authenticate } from '../middlewares/authMiddleware.js';

// 📋 Controladores das operações de Auto‑Replies
import {
  listAutoReplies,
  createAutoReply,
  updateAutoReply,
  deleteAutoReply,
} from '../controllers/autoRepliesController.js';

const router = express.Router();

// GET /api/auto-replies
// Lista todas as respostas automáticas do workspace do usuário
router.get('/', authenticate, listAutoReplies);

// POST /api/auto-replies
// Cria uma nova resposta automática
router.post('/', authenticate, createAutoReply);

// PATCH /api/auto-replies/:id
// Atualiza uma resposta automática pelo ID
router.patch('/:id', authenticate, updateAutoReply);

// DELETE /api/auto-replies/:id
// Exclui uma resposta automática pelo ID
router.delete('/:id', authenticate, deleteAutoReply);

export default router;
