// backend/src/socketHandlers/conversationHandlers.js

import { getIO } from '../socket.js'; // Importa a instância global do Socket.IO

// ============================================================================
// 🧩 Helper local (NÃO-INTRUSIVO)
// ----------------------------------------------------------------------------
// Resolve número brasileiro com/sem dígito 9, consultando o WhatsApp para
// descobrir qual variação realmente existe. Retorna:
//   { wid: '<numero>@c.us', e164: '+55<ddd><local>' }  |  null
//
// Regras:
// - Se vier 9 dígitos começando com 9 -> tenta "com 9" e depois "sem 9".
// - Se vier 8 dígitos -> tenta "com 9" (atual) e depois "sem 9" (legado).
// - Mantém fallback para não quebrar o fluxo (usado mais abaixo).
// ============================================================================
async function resolveWidBR(client, raw) {
  try {
    const digits = String(raw || '').replace(/\D/g, '');
    // aceita 55 opcional e 0 opcional antes do DDD
    const m = digits.match(/^(?:55)?0?(\d{2})(\d{8,9})$/);
    if (!m) return null;

    const [, ddd, local] = m;
    const candidates = new Set();

    if (local.length === 9 && local.startsWith('9')) {
      // cadastrado com 9 -> prioriza com 9
      candidates.add(`+55${ddd}${local}`);
      candidates.add(`+55${ddd}${local.slice(1)}`); // sem 9 (legado)
    } else if (local.length === 8) {
      // cadastrado sem 9 -> prioriza com 9 (real do Brasil atual)
      candidates.add(`+55${ddd}9${local}`);         // atual (com 9)
      candidates.add(`+55${ddd}${local}`);          // legado (sem 9)
    } else {
      // comprimento inesperado mas ainda tenta como veio
      candidates.add(`+55${ddd}${local}`);
    }

    for (const e164 of candidates) {
      const wid = await client.getNumberId(e164.replace('+', ''));
      if (wid?._serialized) {
        return { wid: wid._serialized, e164 };
      }
    }
    return null;
  } catch (e) {
    console.warn('[resolveWidBR] falha ao resolver número:', e?.message || e);
    return null;
  }
}

// -------------------------
// Handlers de Conversas (Socket.IO)
// -------------------------

export function registerConversationHandlers(io, socket, services) {
  // TRACE de registro do handler
  console.log(
    `[TRACE] registerConversationHandlers called for socket.id=${socket.id}, userId=${socket.user?.id}, time=${new Date().toISOString()}`
  );
  if (process.env.DEBUG_HANDLERS === '1') {
    console.trace('[TRACE] Handler stacktrace');
  }
  

  console.log('[DEBUG] services.conversationMessageService no início:', services.conversationMessageService);
  console.log('[DEBUG] services.conversationService no início:', services.conversationService);
  console.log('[DEBUG] services.whatsappSessionService no início:', services.whatsappSessionService);

  if (
    !services.conversationService ||
    !services.conversationMessageService ||
    !services.whatsappSessionService
  ) {
    console.error('❌ Services obrigatórios não injetados em ConversationHandlers!');
    socket.emit('server-error', { error: 'Erro interno: conversationService/conversationMessageService/whatsappSessionService ausentes.' });
    socket.disconnect(true);
    return;
  }

  // Obtém o ID do usuário autenticado no socket
  const userId = socket.user?.id;

  if (!userId) {
    socket.emit('auth-error', { error: 'Usuário não autenticado.' });
    socket.disconnect(true);
    return;
  }

  // Associa o socket a uma sala exclusiva do usuário para emissão segmentada de eventos
  socket.join(`user:${userId}`);

  console.log(`✅ Registered ConversationHandlers for userId=${userId}, socket.id=${socket.id}`);

  // 1️⃣ Listar conversas do usuário
  socket.on('conversation:list', async () => {
    try {
      console.log(`⚡ [conversation:list] userId=${userId}`);
      const conversations = await services.conversationService.listConversationsByUser(userId);
      socket.emit('conversation:list-result', { conversations });
      console.log(`✅ Enviado conversation:list-result com ${conversations.length} conversas`);
    } catch (err) {
      console.error('🔥 [conversation:list] Erro:', err);
      socket.emit('conversation:list-result', { error: err.message });
    }
  });

  // 2️⃣ Obter histórico de mensagens de uma conversa (PAGINADO)
  socket.on('conversation:history', async ({ conversationId, cursor = null, take = 20 }) => {
    console.log('[BACK] Recebido pedido de histórico:', conversationId, userId);
    try {
      console.log(`⚡ [conversation:history] conversationId=${conversationId}, cursor=${cursor}, take=${take}, userId=${userId}`);
      // BUSCA SEGURA: conversa + userId!
      const conversation = await services.conversationService.getConversationById(conversationId, userId);
      if (!conversation) {
        socket.emit('conversation:history-result', { conversationId, messages: [], error: 'Conversa não encontrada ou acesso negado.' });
        return;
      }

      const messages = await services.conversationMessageService.listMessagesByConversationPaginated(
        conversationId,
        userId,
        cursor,
        take
      );

      // LOG CRÍTICO DE AUDITORIA
      console.log(`[DEBUG] Mensagens retornadas no histórico:`, {
        conversationId,
        total: messages.length,
        ids: messages.map(m => m.id)
      });

      socket.emit('conversation:history-result', { conversationId, messages });
      console.log(`✅ Enviado conversation:history-result com ${messages.length} mensagens`);
    } catch (err) {
      console.error('🔥 [conversation:history] Erro:', err);
      socket.emit('conversation:history-result', { conversationId, error: err.message });
    }
  });

  // 3️⃣ Enviar nova mensagem em uma conversa (ENVIO REAL PELO WHATSAPP!)
  // Debounce por socket para proteger contra envio duplo rápido
  let isSending = false;

  socket.on('conversation:send-message', async (data) => {
    if (isSending) {
      console.warn('Duplicate send detected. Ignoring.', data);
      return;
    }
    isSending = true;
    setTimeout(() => { isSending = false; }, 800); // 0.8s de trava (ajuste se necessário)

    console.log(`⚡ [conversation:send-message] userId=${userId}, socket.id=${socket.id}`, data);
    console.log('[CTX][AUDITORIA] Payload recebido no send-message:', {
      userId,
      ...data
    });

    let sentMsg = null;
    let whatsappMsgResult = null;

    try {
      if (!data?.conversationId || !data?.body) {
        console.warn('❌ [conversation:send-message] Dados inválidos para enviar mensagem');
        socket.emit('conversation:send-message-result', {
          status: 'error',
          error: 'Missing required fields',
        });
        return;
      }

      // Sempre derive os campos críticos do backend!
      const conversation = await services.conversationService.getConversationById(data.conversationId, userId);
      if (!conversation) {
        socket.emit('conversation:send-message-result', {
          status: 'error',
          error: 'Conversa não encontrada ou acesso negado',
        });
        return;
      }

      // ============================================================
      // 🔎 RESOLUÇÃO INTELIGENTE DO DESTINATÁRIO (BR com/sem 9)
      // ------------------------------------------------------------
      // Em vez de forçar apenas sufixo @c.us, consultamos o WhatsApp
      // para decidir a variação correta. Isso garante que números
      // salvos com ou sem "9" funcionem no mundo real.
      // ============================================================
      // ...
const activeSession = await services.whatsappSessionService.getActiveSessionForUser(userId);
if (!activeSession?.id) {
  throw new Error('Nenhuma sessão WhatsApp ativa para este usuário.');
}
const manager = services.whatsappSessionService.getActiveClient(activeSession.id);
if (!manager?.client) {
  throw new Error('Sessão WhatsApp não está conectada. Impossível enviar mensagem real.');
}
// ...


      let recipientNumber = conversation.contactNumber || '';
      let resolved = await resolveWidBR(manager.client, recipientNumber);

      // Fallback LEGADO: mantém o comportamento anterior se não resolvido
      if (!resolved) {
        let fallback = String(recipientNumber).replace(/@c\.us$/, '');
        if (!fallback.endsWith('@c.us')) fallback += '@c.us';
        resolved = { wid: fallback, e164: null };
      }

      // 1️⃣ Salva a mensagem local como "pending"
      sentMsg = await services.conversationMessageService.createConversationMessage(
        {
          conversationId: data.conversationId,
          from: conversation.userId,
          to: resolved.wid,       // ← usa o WID resolvido
          body: data.body,
          isFromMe: true,
          timestamp: new Date(),
          read: true,
          delivered: false,
          status: 'pending',
        },
        userId
      );

      // 2️⃣ ENVIO REAL VIA WHATSAPP-WEB.JS!
      // LOG DE ENVIO (para diagnóstico)
      console.log('ENVIANDO PARA WHATSAPP:', resolved.wid, data.body, new Date().toISOString());
      console.log('>> ANTES DE ENVIAR PELO WHATSAPP:', resolved.wid, data.body, Date.now());
      whatsappMsgResult = await manager.client.sendMessage(resolved.wid, data.body);
      console.log('>> DEPOIS DE ENVIAR PELO WHATSAPP:', resolved.wid, data.body, Date.now());

      // --------------------------------------------------------
      // Atualiza mensagem para "sent" e salva wppMessageId retornado
      // --------------------------------------------------------
      const wppMsgId = whatsappMsgResult.id ? (whatsappMsgResult.id.id || whatsappMsgResult.id) : null;
      await services.conversationMessageService.updateConversationMessage(sentMsg.id, userId, {
        status: 'sent',
        delivered: true,
        wppMessageId: wppMsgId,
      });

      sentMsg = {
        ...sentMsg,
        status: 'sent',
        delivered: true,
        wppMessageId: wppMsgId,
      };

      // (Opcional, não-intrusivo) persistir canônico se encontrado
      if (resolved.e164 && services.contactService?.updateContactByConversation) {
        try {
          await services.contactService.updateContactByConversation(conversation.id, userId, {
            phoneE164: resolved.e164,
            phoneLastValidatedAt: new Date()
          });
        } catch (e) {
          console.warn('[conversation:send-message] falha ao persistir phoneE164:', e?.message || e);
        }
      }
      // --------------------------------------------------------

      // Atualiza conversa
      await services.conversationService.updateConversation(data.conversationId, userId, {
        lastMessage: data.body,
        lastTimestamp: new Date(),
        unreadCount: { increment: 0 },
      });
      console.log('✅ [conversation:send-message] Conversa atualizada.');

      // Emitir para todos os clientes do mesmo usuário na sala exclusiva
      const ioGlobal = getIO();
      ioGlobal.to(`user:${userId}`).emit('new-message', { sessionId: activeSession.id, message: sentMsg });

      socket.emit('conversation:send-message-result', {
        status: 'sent',
        message: sentMsg,
      });

      console.log('✅ [conversation:send-message] Mensagem enviada via WhatsApp e emitida via socket.');

    } catch (err) {
      // Atualiza mensagem como 'failed' em caso de erro
      if (sentMsg?.id) {
        await services.conversationMessageService.updateConversationMessage(sentMsg.id, userId, {
          status: 'failed',
          delivered: false,
          errorMessage: err.message,
        });
      }
      socket.emit('conversation:send-message-result', {
        status: 'error',
        error: err.message,
        message: sentMsg,
      });
      console.error('🔥 [conversation:send-message] Erro:', err);
    }
  });
}
