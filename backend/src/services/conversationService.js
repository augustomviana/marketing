/**
 * =============================================================================
 * backend/src/services/conversationService.js
 * ----------------------------------------------------------------------------- 
 * - Serviço de pipeline das conversas e mensagens do WhatsApp.
 *
 * - Garante integridade dos dados usuário/conversa/mensagem.
 * - Cria conversas automaticamente se não existirem.
 * - Normaliza números para padrão WhatsApp (@c.us).
 * - Emite eventos para Socket.IO global.
 * - ATUALIZADO: Sempre propaga corretamente o whatsappSessionId (CRÍTICO!).
 * - Protege o banco contra registros inválidos (nunca salva mensagem sem sessionId).
 * - INTEGRAÇÃO IA: Resposta automática via IA habilitada (usa provedor real).
 * =============================================================================
 */

import { prisma } from '../prisma.js';
import { orchestrateLLMResponse } from './ia/llmOrchestratorService.js';
import { classifyIntent } from './ia/intentClassifierService.js';

// IMPORTANTE: Importe o serviço real de envio WhatsApp!
import { sendMessage as sendWhatsappMessage } from './whatsappSessionService.js'; // <-- ESSENCIAL!

/**
 * Garante que o número está no padrão @c.us.
 */
function ensureContactNumber(contactNumber) {
  if (!contactNumber) return contactNumber;
  return contactNumber.endsWith('@c.us') ? contactNumber : contactNumber + '@c.us';
}

/**
 * Aplica ensureContactNumber a um objeto de conversa ou array.
 */
function normalizeContactNumberInConversation(conv) {
  if (Array.isArray(conv)) {
    return conv.map(normalizeContactNumberInConversation);
  }
  if (conv && typeof conv === 'object') {
    return {
      ...conv,
      contactNumber: ensureContactNumber(conv.contactNumber),
    };
  }
  return conv;
}

/**
 * Cria uma nova conversa.
 */
export async function createConversation(data) {
  if (!data?.userId || !data?.contactNumber) {
    throw new Error('Missing required fields: userId or contactNumber');
  }
  const toSave = { ...data, contactNumber: ensureContactNumber(data.contactNumber) };
  const conv = await prisma.conversation.create({ data: toSave });
  return normalizeContactNumberInConversation(conv);
}

/**
 * Lista conversas do usuário, opcionalmente com as mensagens.
 */
export async function listConversationsByUser(userId, includeMessages = false) {
  if (!userId) throw new Error('Missing userId');

  const include = includeMessages
    ? { conversationMessages: { orderBy: { timestamp: 'asc' } } }
    : undefined;

  const result = await prisma.conversation.findMany({
    where: { userId },
    include,
    orderBy: { updatedAt: 'desc' },
  });

  return normalizeContactNumberInConversation(result);
}

/**
 * Recupera uma conversa específica com mensagens.
 */
export async function getConversationById(id, userId) {
  if (!id || !userId) throw new Error('Missing conversationId or userId');
  const conv = await prisma.conversation.findFirst({
    where: { id, userId },
    include: {
      conversationMessages: { orderBy: { timestamp: 'asc' } },
    },
  });
  return normalizeContactNumberInConversation(conv);
}

/**
 * Atualiza dados da conversa (multi-tenant seguro).
 */
export async function updateConversation(id, userId, data) {
  if (!id || !userId) throw new Error('Missing conversationId or userId');
  const toSave = data.contactNumber
    ? { ...data, contactNumber: ensureContactNumber(data.contactNumber) }
    : data;
  const updated = await prisma.conversation.updateMany({
    where: { id, userId },
    data: toSave,
  });
  if (updated.count === 1) {
    return getConversationById(id, userId);
  }
  return updated;
}

/**
 * Deleta uma conversa (multi-tenant seguro).
 */
export async function deleteConversation(id, userId) {
  if (!id || !userId) throw new Error('Missing conversationId or userId');
  return prisma.conversation.deleteMany({
    where: { id, userId },
  });
}

/**
 * Normaliza mensagem recebida, garantindo whatsappSessionId nunca nulo.
 */
function normalizeIncomingMessage(data, sessionId) {
  return {
    wppMessageId: data.wppMessageId || data.id?.id || "",
    from: data.from,
    to: data.to,
    body: data.body,
    type: data.type ?? 'chat',
    isFromMe: data.isFromMe,
    timestamp: typeof data.timestamp === "number"
      ? (data.timestamp > 1e12
        ? new Date(data.timestamp)
        : new Date(data.timestamp * 1000))
      : (data.timestamp ? new Date(data.timestamp) : new Date()),
    whatsappSessionId: data.whatsappSessionId || sessionId
  };
}

/**
 * Busca histórico recente de mensagens para contexto da IA.
 */
async function getConversationHistory(conversationId, limit = 5) {
  try {
    const messages = await prisma.conversationMessage.findMany({
      where: { conversationId },
      orderBy: { timestamp: 'desc' },
      take: limit,
      select: { body: true, isFromMe: true }
    });
    return messages
      .reverse()
      .map(msg => msg.isFromMe ? `Assistente: ${msg.body}` : `Cliente: ${msg.body}`);
  } catch (error) {
    console.error('❌ Erro ao buscar histórico:', error);
    return [];
  }
}

/**
 * Envia resposta via WhatsApp (USANDO O SERVIÇO REAL).
 * @param {string} to - Número de destino 
 * @param {string} message - Mensagem a enviar
 * @param {string} sessionId - ID da sessão WhatsApp
 */
async function sendWhatsappResponse(to, message, sessionId) {
  try {
    // Chamada real do serviço WhatsApp (garante registro na base do sistema)
    const result = await sendWhatsappMessage(sessionId, to, message);
    if (result.success) {
      console.log(`✅ Resposta IA enviada via WhatsApp para ${to} usando sessão ${sessionId}`);
      return true;
    } else {
      console.error('❌ Erro ao enviar via WhatsApp:', result.error);
      return false;
    }
  } catch (error) {
    console.error('❌ Erro ao enviar resposta WhatsApp:', error);
    return false;
  }
}

/**
 * Processa uma mensagem recebida do WhatsApp, encontra/cria a conversa e salva a mensagem.
 * NOVO: Integra resposta automática via IA se habilitada.
 */
console.log("!!! TESTE DE VERSÃO - ConversationService ATIVO !!!", new Date().toISOString());

export async function processIncomingWhatsappMessage(userId, rawMessageData, io = null, sessionId = null) {
  console.log('⚡ [processIncomingWhatsappMessage] Iniciando processamento.', { userId, rawMessageData, sessionId });

  if (!userId || !rawMessageData || (!rawMessageData.wppMessageId && !rawMessageData.id)) {
    console.error("🔥 [processIncomingWhatsappMessage] Missing required fields:", { userId, rawMessageData });
    throw new Error('Missing required fields for processing incoming message.');
  }

  // >>> Normaliza mensagem e garante whatsappSessionId válido
  const messageData = normalizeIncomingMessage(rawMessageData, sessionId);

  if (!messageData.whatsappSessionId) {
    console.error("🔥 [processIncomingWhatsappMessage] whatsappSessionId está indefinido! Não é possível salvar mensagem sem sessionId.", { userId, messageData, sessionId });
    throw new Error('whatsappSessionId indefinido. Mensagem NÃO salva (corrija o fluxo de handlers).');
  }

  // Garante que chatId está sempre @c.us
  const chatId = messageData.isFromMe ? messageData.to : messageData.from;
  const contactNumber = ensureContactNumber(chatId.replace(/@c\.us$/,''));


  if (!contactNumber) {
    console.error("🔥 [processIncomingWhatsappMessage] Could not determine contactNumber:", { chatId, messageData });
    throw new Error('Could not determine contactNumber from incoming message.');
  }

  try {
    // Busca conversa existente entre este user e este contato
    let conversation = await prisma.conversation.findFirst({
      where: { userId, contactNumber },
    });

    if (!conversation) {
      // Busca o contato para tentar obter nome
      const contact = await prisma.contact.findFirst({
        where: { userId, phoneNumber: contactNumber.replace('@c.us', '') }
      });

      conversation = await prisma.conversation.create({
        data: {
          userId,
          contactNumber,
          contactName: contact?.name || contactNumber,
          lastMessage: messageData.body || '',
          lastTimestamp: messageData.timestamp instanceof Date ? messageData.timestamp : new Date(messageData.timestamp),
          unreadCount: 1,
        },
      });
      console.log(`✅ [processIncomingWhatsappMessage] Nova conversa criada para userId: ${userId}, contactNumber: ${contactNumber}`);
    } else {
      // Atualiza lastMessage, lastTimestamp e unreadCount
      const shouldIncrementUnread = !messageData.isFromMe;
      conversation = await prisma.conversation.update({
        where: { id: conversation.id, userId },
        data: {
          lastMessage: messageData.body || '',
          lastTimestamp: messageData.timestamp instanceof Date ? messageData.timestamp : new Date(messageData.timestamp),
          unreadCount: shouldIncrementUnread ? { increment: 1 } : conversation.unreadCount,
        }
      });
      console.log(`✅ [processIncomingWhatsappMessage] Conversa existente atualizada para userId: ${userId}, contactNumber: ${contactNumber}`);
    }

    // Salva a mensagem na tabela de mensagens da conversa
    const conversationMessage = await prisma.conversationMessage.create({
      data: {
        conversationId: conversation.id,
        wppMessageId: messageData.wppMessageId,
        from: messageData.from,
        to: messageData.to,
        body: messageData.body || '',
        isFromMe: messageData.isFromMe,
        timestamp: messageData.timestamp instanceof Date ? messageData.timestamp : new Date(messageData.timestamp),
        read: false,
        delivered: true,
      },
    });

    // Salva também a mensagem bruta na WhatsappMessage
    try {
      await prisma.whatsappMessage.create({
        data: {
          wppMessageId: messageData.wppMessageId,
          whatsappSessionId: messageData.whatsappSessionId,
          from: messageData.from,
          to: messageData.to,
          body: messageData.body,
          type: messageData.type,
          timestamp: messageData.timestamp,
          isFromMe: messageData.isFromMe,
          read: false,
          ack: 0
        }
      });
      console.log('[WhatsappMessageService] ✅ WhatsappMessage criada com sessionId:', messageData.whatsappSessionId);
    } catch (err) {
      if (err.code === 'P2002') {
        console.warn('[WhatsappMessageService] ⚠️ WhatsappMessage já existe para wppMessageId:', messageData.wppMessageId);
      } else {
        console.error('[WhatsappMessageService] 🔥 Erro ao criar WhatsappMessage:', err);
      }
    }

    // >>> EMISSÃO GLOBAL DE SOCKET.IO PARA TODOS OS BROWSERS DO USUÁRIO
    if (io && userId) {
      io.to(userId).emit('new-message', {
        sessionId,
        message: conversationMessage,
        conversation: normalizeContactNumberInConversation(conversation),
      });
      console.log(`[SOCKET] Emitido 'new-message' para userId=${userId} na conversa ${conversation.id}`);
    }

    // 🤖 NOVA FUNCIONALIDADE: RESPOSTA AUTOMÁTICA VIA IA
    // Só processa se a mensagem NÃO for enviada por mim (isFromMe = false)
    if (!messageData.isFromMe && messageData.body && messageData.body.trim()) {
      console.log('🤖 [AI] Verificando se IA está habilitada para resposta automática...');

      // Busca User para obter workspaceId
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { workspaceId: true }
      });

      const workspaceId = user?.workspaceId || 'default';


      // Verifica se IA está ativa
      const aiConfig = await prisma.aiConfig.findFirst({
        where: {
          workspaceId,
          enabled: true,
          apiKey: { not: '' }
        },
      });

      if (aiConfig) {
        console.log('🤖 [AI] Configuração IA encontrada e ativa. Processando resposta...');

        try {
          // Classifica intenção da mensagem (opcional, para analytics)
          const intentResult = await classifyIntent({
            workspaceId,
            message: messageData.body,
            userId,
            messageId: conversationMessage.id
          });

          if (intentResult.success) {
            console.log(`🧠 [AI] Intenção classificada: ${intentResult.intent}`);
          }

          // Busca histórico da conversa para contexto
          const history = await getConversationHistory(conversation.id, 5);

          // Gera resposta automática via IA
          // Gera resposta via ORQUESTRADOR (RAG por campanha > Web > Filtro)
          const result = await orchestrateLLMResponse({
            workspaceId,
            prompt: messageData.body,
            campaignId: conversation.campaignId ?? null,                 // ← inclui campanha
            leadId: conversation.leadId ?? null,                         // ← inclui lead (se houver)
            whatsapp:
              (conversation.contactNumberE164?.replace('@c.us','') ??
               conversation.contactNumber?.replace('@c.us','') ??
               messageData.from.replace('@c.us','')) || null,            // ← telefone “limpo”
            userId,
          });
          

console.log('[AI ROUTE]', { source: result?.source, success: result?.success });

if (result?.success && result?.answer) {
  const answerText = result.answer;
  console.log(`🤖 [AI] Resposta gerada com sucesso (via ${result.source}):`, answerText);

  // Salva a resposta da IA como nova mensagem
  const aiMessage = await prisma.conversationMessage.create({
    data: {
      conversationId: conversation.id,
      wppMessageId: `ai_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      from: messageData.to,         // resposta sai do nosso lado
      to: messageData.from,         // volta para o cliente
      body: answerText,
      isFromMe: true,
      timestamp: new Date(),
      read: true,
      delivered: false
    },
  });

  // Atualiza conversa
  await prisma.conversation.update({
    where: { id: conversation.id },
    data: {
      lastMessage: answerText,
      lastTimestamp: new Date(),
    }
  });

  // Envia via WhatsApp
  const sent = await sendWhatsappResponse(
    messageData.from,
    answerText,
    messageData.whatsappSessionId
  );

  if (sent) {
    await prisma.conversationMessage.update({
      where: { id: aiMessage.id },
      data: { delivered: true }
    });
    console.log('✅ [AI] Resposta enviada com sucesso via WhatsApp');
  } else {
    console.error('❌ [AI] Falha ao enviar resposta da IA via WhatsApp');
  }

  // Emite via Socket.IO
  if (io && userId) {
    io.to(userId).emit('new-message', {
      sessionId,
      message: aiMessage,
      conversation: normalizeContactNumberInConversation(conversation),
      isAiResponse: true
    });
    console.log(`[SOCKET] Emitida resposta IA para userId=${userId}`);
  }

} else {
  // Mantém o padrão legado: apenas loga a falha, sem enviar mensagem “genérica”
  console.warn('⚠️ [AI] Falha ao gerar resposta via orquestrador', {
    workspaceId,
    source: result?.source,
    model: result?.usedModel,
    reason: result?.reason
  });
}


        } catch (aiError) {
          console.error('❌ [AI] Erro no processamento de IA:', aiError);
        }

      } else {
        console.log('⚠️ [AI] Configuração IA não encontrada ou inativa para workspaceId:', workspaceId);
      }
    }

    return {
      message: conversationMessage,
      conversation: normalizeContactNumberInConversation(conversation)
    };

  } catch (err) {
    console.error('🔥 [processIncomingWhatsappMessage] Erro durante processamento/salvamento:', err);
    throw err;
  }
}
