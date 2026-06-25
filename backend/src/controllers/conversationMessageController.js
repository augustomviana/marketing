// backend/src/controllers/conversationMessageController.js

// -------------------------
// Controller: ConversationMessage
// -------------------------

import * as conversationMessageService from '../services/conversationMessageService.js';
import * as whatsappSessionService from '../services/whatsappSessionService.js'; // Importante para validação de sessão

/**
 * Cria uma nova mensagem na conversa (multi-tenant seguro, status robusto)
 * @param {Request} req
 * @param {Response} res
 */
export async function create(req, res, next) {
  try {
    const data = req.body;
    const userId = req.user.id;

    if (!data?.conversationId || !data?.body) {
      return res.status(400).json({ error: 'Missing required fields: conversationId or body' });
    }

    // Validação robusta de sessão WhatsApp conectada antes de criar a mensagem
    const sessionStatus = await whatsappSessionService.getSessionStatusByUserId(userId);
    let status, created;

    if (!sessionStatus || sessionStatus !== 'CONNECTED') {
      // Se não conectado, salva como pending
      status = 'pending';
      created = await conversationMessageService.createConversationMessage(
        { ...data, status: 'pending' },
        userId
      );
      return res.status(202).json({
        status: 'pending',
        message: created,
        error: 'Sessão WhatsApp não conectada. Mensagem salva como pendente.',
      });
    }

    // Se conectado, salva como sent (ou customiza conforme integração real)
    status = 'sent';
    created = await conversationMessageService.createConversationMessage(
      { ...data, status: 'sent' },
      userId
    );

    return res.status(201).json({
      status: 'sent',
      message: created,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Lista mensagens de uma conversa com paginação cursor-based (multi-tenant seguro)
 * @param {Request} req
 * @param {Response} res
 * 
 * Query params suportados:
 * - cursor (timestamp ou messageId, opcional)
 * - take (quantidade, opcional, default 20)
 */
export async function listByConversation(req, res, next) {
  try {
    const { conversationId } = req.params;
    const userId = req.user.id;
    const { cursor, take } = req.query;

    if (!conversationId) {
      return res.status(400).json({ error: 'Missing conversationId' });
    }

    // Usa função paginada!
    const messages = await conversationMessageService.listMessagesByConversationPaginated(
      conversationId,
      userId,
      cursor || null,
      take ? parseInt(take, 10) : 20
    );

    res.json(messages);
  } catch (err) {
    next(err);
  }
}

/**
 * Marca mensagem como lida (multi-tenant seguro)
 * @param {Request} req
 * @param {Response} res
 */
export async function markAsRead(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    if (!id) return res.status(400).json({ error: 'Missing message id' });
    const updated = await conversationMessageService.markMessageAsRead(id, userId);
    res.json(updated);
  } catch (err) {
    next(err);
  }
}

/**
 * Atualiza uma mensagem (multi-tenant seguro)
 * @param {Request} req
 * @param {Response} res
 */
export async function update(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const data = req.body;
    if (!id) return res.status(400).json({ error: 'Missing message id' });
    const updated = await conversationMessageService.updateConversationMessage(id, userId, data);
    res.json(updated);
  } catch (err) {
    next(err);
  }
}

/**
 * Deleta uma mensagem (multi-tenant seguro)
 * @param {Request} req
 * @param {Response} res
 */
export async function remove(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    if (!id) return res.status(400).json({ error: 'Missing message id' });
    const deleted = await conversationMessageService.deleteConversationMessage(id, userId);
    res.json(deleted);
  } catch (err) {
    next(err);
  }
}
