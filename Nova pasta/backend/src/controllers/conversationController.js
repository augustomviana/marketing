
//backend/src/controllers/conversationController.js

// -------------------------
// Controller de Conversas //backend/src/controllers/conversationController.js
// -------------------------
import * as conversationService from '../services/conversationService.js';

/**
 * Cria uma nova conversa
 */
export async function createConversation(req, res) {
  console.log('[CTX][AUDITORIA] createConversation:', {
    userId: req.user?.id,
    path: req.path,
    method: req.method,
    body: req.body,
    timestamp: new Date().toISOString(),
  });
  
  try {
    const data = req.body;
    const userId = req.user.id; // Sempre do JWT
    if (!data.contactNumber) {
      return res.status(400).json({ error: 'Missing required field: contactNumber' });
    }
    // Monta o objeto com userId do JWT, nunca do body
    const conversation = await conversationService.createConversation({
      ...data,
      userId
    });
    res.status(201).json(conversation);
  } catch (err) {
    console.error('❌ [createConversation]', err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * Lista todas as conversas do usuário autenticado
 */
export async function listConversations(req, res) {
  try {
    const userId = req.user.id;
    const conversations = await conversationService.listConversationsByUser(userId);
    res.json(conversations);
  } catch (err) {
    console.error('❌ [listConversations]', err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * Busca uma conversa por ID (multi-tenant seguro)
 */
export async function getConversation(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    if (!id) {
      return res.status(400).json({ error: 'Missing conversation id' });
    }
    const conversation = await conversationService.getConversationById(id, userId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found or access denied' });
    }
    res.json(conversation);
  } catch (err) {
    console.error('❌ [getConversation]', err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * Atualiza uma conversa (multi-tenant seguro)
 */
export async function updateConversation(req, res) {
  console.log('[CTX][AUDITORIA] updateConversation:', {
    userId: req.user?.id,
    path: req.path,
    method: req.method,
    params: req.params,
    body: req.body,
    timestamp: new Date().toISOString(),
  });
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const data = req.body;
    if (!id) {
      return res.status(400).json({ error: 'Missing conversation id' });
    }
    const updated = await conversationService.updateConversation(id, userId, data);
    // updateMany retorna um objeto com count — boa prática é retornar erro se count === 0
    if (!updated || updated.count === 0) {
      return res.status(404).json({ error: 'Conversation not found or access denied' });
    }
    res.json({ success: true, count: updated.count });
  } catch (err) {
    console.error('❌ [updateConversation]', err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * Deleta uma conversa (multi-tenant seguro)
 */
export async function deleteConversation(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    if (!id) {
      return res.status(400).json({ error: 'Missing conversation id' });
    }
    const deleted = await conversationService.deleteConversation(id, userId);
    // deleteMany retorna um objeto com count — retornar erro se nada foi deletado
    if (!deleted || deleted.count === 0) {
      return res.status(404).json({ error: 'Conversation not found or access denied' });
    }
    res.json({ success: true, count: deleted.count });
  } catch (err) {
    console.error('❌ [deleteConversation]', err);
    res.status(500).json({ error: err.message });
  }
}
