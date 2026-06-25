//backend/src/routes/conversationMessageRoutes.js

// -------------------------
// Rotas: ConversationMessage
// -------------------------

import express from 'express';
import * as controller from '../controllers/conversationMessageController.js';

const router = express.Router();

// Listar mensagens de uma conversa (suporta paginação cursor-based por query params: ?cursor=TIMESTAMP&take=20)
router.get('/conversation/:conversationId', controller.listByConversation);

// Criar nova mensagem
router.post('/', controller.create);

// Marcar como lida
router.patch('/:id/read', controller.markAsRead);

// Atualizar conteúdo
router.put('/:id', controller.update);

// Deletar
router.delete('/:id', controller.remove);

export default router;
