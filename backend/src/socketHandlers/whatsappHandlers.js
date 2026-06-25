// backend/src/socketHandlers/whatsappHandlers.js

import * as whatsappSessionService from '../services/whatsappSessionService.js';
import * as conversationService from '../services/conversationService.js';

function TRACE(...args) {
  console.log('[TRACE:whatsappHandlers]', ...args);
}

export function registerWhatsappHandlers(io, socket, services) {
  TRACE('Registrando handlers Socket.IO para userId:', socket.user?.id, 'socket.id:', socket.id);

  // Checagem de services obrigatórios
  if (
    !services ||
    !services.whatsappSessionService ||
    !services.conversationService ||
    !services.conversationMessageService
  ) {
    console.error("🔥 [whatsappHandlers] ERRO FATAL: Serviços obrigatórios não injetados corretamente!");
    console.error("[whatsappHandlers] Services injetados:", services);
    socket.emit('server-error', { error: "Server configuration error: Missing required services." });
    socket.disconnect(true);
    return;
  }

  const userId = socket.user?.id;
  if (!userId) {
    TRACE('Connection without valid authenticated user. Disconnecting socket id:', socket.id);
    socket.emit('auth-error', { error: 'Usuário não autenticado.' });
    socket.disconnect(true);
    return;
  }

  socket.join(userId);
  TRACE(`WhatsApp handlers initialized for User ID: ${userId}, Socket ID: ${socket.id}. Joined room: ${userId}`);

  // Sessão WhatsApp
  socket.on('start-session', async (payload = {}) => {
    const { sessionId: requestSessionId } = payload;
    try {
      const session = await services.whatsappSessionService.createOrGetSessionForUser(userId, requestSessionId);
      if (!session || !session.id) throw new Error('Failed to create or get session.');
      await services.whatsappSessionService.initWhatsappClientSocketIO(userId, session.id, socket);
    } catch (error) {
      socket.emit('session-error', { sessionId: requestSessionId, error: error.message || "Failed to start WhatsApp session." });
    }
  });

  socket.on('create-session', async () => {
    try {
      const newSession = await services.whatsappSessionService.createOrGetSessionForUser(userId, null);
      if (!newSession || !newSession.id) throw new Error('Failed to create new session.');
      await services.whatsappSessionService.initWhatsappClientSocketIO(userId, newSession.id, socket);
      socket.emit('session-created', { sessionId: newSession.id, status: newSession.status });
    } catch (error) {
      socket.emit('session-error', { sessionId: null, error: error.message || "Failed to create new session." });
    }
  });

  socket.on('request-qr', async ({ sessionId }) => {
    if (!sessionId) {
      socket.emit('session-error', { sessionId, error: 'Session ID missing.' });
      return;
    }
    try {
      const sessionMetadata = await services.whatsappSessionService.getSessionMetadata(sessionId);
      if (!sessionMetadata || sessionMetadata.owner !== userId) {
        socket.emit('session-error', { sessionId, error: "Unauthorized or session not found." });
        socket.emit('whatsapp-qr', { sessionId, qr: null, status: 'UNAUTHORIZED' });
        socket.emit('whatsapp-status', { sessionId, status: 'UNAUTHORIZED' });
        return;
      }
      await services.whatsappSessionService.initWhatsappClientSocketIO(userId, sessionId, socket);
      const latestQr = await services.whatsappSessionService.getStoredQr(sessionId);
      if (latestQr) {
        socket.emit('whatsapp-qr', { sessionId, qr: latestQr, status: 'QR' });
        socket.emit('whatsapp-status', { sessionId, status: 'QR' });
      } else {
        services.whatsappSessionService.getSessionStatus(sessionId, socket);
      }
    } catch (error) {
      socket.emit('session-error', { sessionId, error: error.message || "Error retrieving QR code." });
      socket.emit('whatsapp-qr', { sessionId, qr: null, status: 'ERROR' });
      socket.emit('whatsapp-status', { sessionId, status: 'ERROR' });
    }
  });

  socket.on('request-session-status', async ({ sessionId: requestSessionId }) => {
    try {
      let targetSessionId = requestSessionId;
      if (!targetSessionId) {
        const activeSession = await services.whatsappSessionService.getActiveSessionForUser(userId);
        if (activeSession) {
          targetSessionId = activeSession.id;
        } else {
          socket.emit('whatsapp-status', { sessionId: null, status: 'NO_ACTIVE_SESSION' });
          return;
        }
      } else {
        const sessionMetadata = await services.whatsappSessionService.getSessionMetadata(targetSessionId);
        if (!sessionMetadata || sessionMetadata.owner !== userId) {
          socket.emit('session-error', { sessionId: targetSessionId, error: 'Session not found or does not belong to user.' });
          socket.emit('whatsapp-status', { sessionId: targetSessionId, status: 'VALIDATION_ERROR' });
          return;
        }
      }
      services.whatsappSessionService.getSessionStatus(targetSessionId, socket);
    } catch (error) {
      socket.emit('session-error', { sessionId: requestSessionId, error: error.message || "Error requesting session status." });
      socket.emit('whatsapp-status', { sessionId: requestSessionId, status: 'ERROR_REQUESTING_STATUS' });
    }
  });

  socket.on('stop-session', async ({ sessionId }) => {
    if (!sessionId) {
      socket.emit('session-error', { sessionId, error: 'Session ID missing.' });
      return;
    }
    try {
      const sessionMetadata = await services.whatsappSessionService.getSessionMetadata(sessionId);
      if (!sessionMetadata || sessionMetadata.owner !== userId) {
        socket.emit('session-error', { sessionId, error: "Unauthorized or session not found." });
        socket.emit('whatsapp-status', { sessionId, status: 'VALIDATION_ERROR' });
        return;
      }
      await services.whatsappSessionService.stopWhatsappClient(sessionId);
      socket.emit('session-stopped', { sessionId });
    } catch (error) {
      socket.emit('session-error', { sessionId, error: error.message || "Failed to stop WhatsApp session." });
      socket.emit('whatsapp-status', { sessionId, status: 'ERROR_STOPPING' });
    }
  });

  socket.on('reset-session', async ({ sessionId }) => {
    if (!sessionId) {
      socket.emit('session-error', { sessionId, error: 'Session ID missing.' });
      return;
    }
    try {
      const sessionMetadata = await services.whatsappSessionService.getSessionMetadata(sessionId);
      if (!sessionMetadata || sessionMetadata.owner !== userId) {
        socket.emit('session-error', { sessionId, error: "Unauthorized or session not found." });
        socket.emit('whatsapp-status', { sessionId, status: 'VALIDATION_ERROR' });
        return;
      }
      await services.whatsappSessionService.resetWhatsappSession(sessionId);
      socket.emit('session-reset', { sessionId });
    } catch (error) {
      socket.emit('session-error', { sessionId, error: error.message || "Failed to reset WhatsApp session." });
      socket.emit('whatsapp-status', { sessionId, status: 'ERROR_RESETTING' });
    }
  });

  // Conversas e Mensagens
  socket.on('conversation:list', async () => {
    try {
      const conversations = await services.conversationService.listConversationsByUser(userId);
      socket.emit('conversation:list-result', { conversations });
    } catch (err) {
      socket.emit('conversation:list-result', { conversations: [], error: err?.message || "Erro ao buscar conversas." });
    }
  });

  // ======= NOVO HANDLER DE HISTÓRICO (SUPORTE A PAGINAÇÃO) ==========
  socket.on('conversation:history', async (payload = {}) => {
    const { conversationId, cursor = null, take = 20 } = payload;
    if (!conversationId) {
      socket.emit('conversation:history-result', { conversationId, messages: [], error: 'ConversationId não informado.' });
      return;
    }
    try {
      const conversation = await services.conversationService.getConversationById(conversationId, userId);
      if (!conversation) {
        socket.emit('conversation:history-result', { conversationId, messages: [], error: 'Conversa não encontrada ou acesso não autorizado.' });
        return;
      }
      // BUSCA PAGINADA SEGURA
      const messages = await services.conversationMessageService.listMessagesByConversationPaginated(
        conversationId, userId, cursor, take
      );
      // === LOG DETALHADO DO RETORNO ===
      console.log(`[DEBUG][BACKEND] conversation:history emit -> convId=${conversationId}, total=${messages.length}, ids=[${messages.map(m => m.id || m.wppMessageId).join(',')}]`);
      socket.emit('conversation:history-result', { conversationId, messages });
    } catch (err) {
      socket.emit('conversation:history-result', { conversationId, messages: [], error: err?.message || 'Erro ao buscar histórico de mensagens.' });
    }
  });

  // ENVIO DE MENSAGEM - ROBUSTO E PADRONIZADO
  socket.on('conversation:send-message', async ({ conversationId, body }) => {
    if (!conversationId || !body) {
      socket.emit('conversation:error', { error: 'conversationId e body são obrigatórios' });
      return;
    }
    try {
      const conversation = await services.conversationService.getConversationById(conversationId, userId);
      if (!conversation || conversation.userId !== userId) {
        socket.emit('conversation:error', { error: 'Conversa não encontrada ou acesso não autorizado.' });
        return;
      }

      // Padronize número: sempre @c.us
      let recipientNumber = conversation.contactNumber;
      if (!recipientNumber.endsWith('@c.us')) {
        recipientNumber = recipientNumber + '@c.us';
      }

      // Busca sessão ativa e client
      const whatsappSession = await services.whatsappSessionService.getActiveSessionForUser(userId);
      if (!whatsappSession) {
        socket.emit('conversation:error', { error: 'Nenhuma sessão WhatsApp ativa encontrada para o usuário.' });
        return;
      }
      const whatsappSessionId = whatsappSession.id;
      const manager = services.whatsappSessionService.getActiveClient(whatsappSessionId);
      if (!manager || !manager.client) {
        socket.emit('conversation:error', { error: 'Sessão WhatsApp não conectada ou não pronta para enviar mensagens.' });
        return;
      }

      // Salva mensagem localmente (from correto)
      const localMessage = await services.conversationMessageService.createConversationMessage({
        conversationId: conversationId,
        from: whatsappSession.phoneNumber || userId,
        to: recipientNumber,
        body: body,
        isFromMe: true,
        timestamp: new Date(),
        read: true,
        delivered: false
      });

      try {
        const wppMessage = await manager.sendMessage(recipientNumber, body);
        await services.conversationMessageService.updateConversationMessage(localMessage.id, {
          wppMessageId: wppMessage.id.id
        });
      } catch (whatsappErr) {
        socket.emit('conversation:error', { error: whatsappErr.message || "Falha no envio da mensagem via WhatsApp." });
        await services.conversationMessageService.updateConversationMessage(localMessage.id, {});
      }

      await services.conversationService.updateConversation(conversationId, {
        lastMessage: body,
        lastTimestamp: new Date(),
      });
      io.to(userId).emit('new-message', { sessionId: whatsappSessionId, message: localMessage, conversationId: conversationId });
    } catch (err) {
      socket.emit('conversation:error', { error: err.message || 'Erro ao processar envio de mensagem.' });
    }
  });

  socket.on('disconnect', (reason) => {
    TRACE('[socket:disconnect] Evento recebido', { userId, socketId: socket.id, reason });
  });
}
