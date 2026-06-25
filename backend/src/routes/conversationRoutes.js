// -------------------------
// Rotas de Conversas
// -------------------------
import express from 'express';
import * as controller from '../controllers/conversationController.js';

const router = express.Router();

// Lista conversas do usuário
router.get('/', controller.listConversations);

// Cria nova conversa
router.post('/', controller.createConversation);

// Recupera dados de uma conversa específica
router.get('/:id', controller.getConversation);

// Atualiza dados de uma conversa
router.put('/:id', controller.updateConversation);

// Deleta uma conversa
router.delete('/:id', controller.deleteConversation);

export default router;
