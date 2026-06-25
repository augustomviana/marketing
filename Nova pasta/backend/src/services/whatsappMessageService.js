// backend/src/services/whatsappMessageService.js

import { prisma } from '../prisma.js';

function log(...args) { console.log('[WhatsappMessageService]', ...args); }
function warn(...args) { console.warn('[WhatsappMessageService]', ...args); }
function error(...args) { console.error('[WhatsappMessageService]', ...args); }

/**
 * Cria ou atualiza uma mensagem (idempotente)
 * Usa o wppMessageId como chave única para upsert.
 * @param {string} sessionId - WhatsappSessionId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createOrUpdateMessage(sessionId, data) {
  log('Attempting createOrUpdateMessage:', { sessionId, wppMessageId: data?.wppMessageId });

  if (!sessionId || !data || !data.wppMessageId) {
    error('Validation failed for createOrUpdateMessage: Missing required fields.', data);
    throw new Error('Missing required fields for createOrUpdateMessage.');
  }

  try {
    const saved = await prisma.whatsappMessage.upsert({
      where: { wppMessageId: data.wppMessageId },
      create: {
        whatsappSessionId: sessionId,
        wppMessageId: data.wppMessageId,
        from: data.from,
        to: data.to,
        body: data.body ?? '',
        type: data.type ?? 'chat',
        isFromMe: data.isFromMe ?? false,
        timestamp: data.timestamp ? new Date(data.timestamp) : new Date(),
        read: data.read ?? false,
        ack: data.ack ?? 0
      },
      update: {
        from: data.from,
        to: data.to,
        body: data.body ?? '',
        type: data.type ?? 'chat',
        isFromMe: data.isFromMe ?? false,
        timestamp: data.timestamp ? new Date(data.timestamp) : new Date(),
        read: data.read ?? false,
        ack: data.ack ?? 0,
        updatedAt: new Date()
      }
    });
    log('✅ WhatsappMessage upserted:', saved.id);
    return saved;
  } catch (err) {
    error('❌ Error in createOrUpdateMessage:', err);
    throw err;
  }
}

/**
 * Salva uma mensagem (não idempotente)
 * Usada quando duplicidade NÃO é um problema esperado.
 * @param {Object} data
 */
export async function saveWhatsappMessage(data) {
  log('Attempting to save WhatsappMessage:', { wppMessageId: data?.wppMessageId });

  if (
    !data ||
    !data.wppMessageId ||
    !data.whatsappSessionId ||
    !data.from ||
    !data.to ||
    !data.body ||
    data.isFromMe == null ||
    !data.timestamp
  ) {
    error('Validation failed for saveWhatsappMessage: Missing or invalid required fields.', data);
    throw new Error('Missing or invalid required fields for saving WhatsappMessage.');
  }

  try {
    const savedMessage = await prisma.whatsappMessage.create({
      data: {
        ...data,
        timestamp: data.timestamp instanceof Date ? data.timestamp : new Date(data.timestamp),
        type: data.type ?? 'chat',
        read: data.read ?? false,
        ack: data.ack ?? 0,
      },
    });
    log('✅ WhatsappMessage created:', savedMessage.id);
    return savedMessage;
  } catch (err) {
    if (err.code === 'P2002' && err.meta?.target?.includes('wppMessageId')) {
      warn('⚠️ Duplicate wppMessageId:', data.wppMessageId, 'Ignoring save.');
      return null;
    }
    error('❌ Error saving WhatsappMessage:', err);
    throw err;
  }
}

/**
 * Atualiza o ACK de uma mensagem existente (agora robusto)
 * @param {string} wppMessageId
 * @param {number} ack
 */
export async function updateWhatsappMessageAck(wppMessageId, ack) {
  log('Attempting to updateWhatsappMessageAck:', { wppMessageId, ack });

  if (!wppMessageId || ack == null) {
    error('Validation failed for updateWhatsappMessageAck: Missing wppMessageId or ack.');
    throw new Error('Missing wppMessageId or ack for updateWhatsappMessageAck.');
  }

  try {
    const updated = await prisma.whatsappMessage.update({
      where: { wppMessageId },
      data: { ack, updatedAt: new Date() },
    });
    log('✅ WhatsappMessage ACK updated:', updated.id);
    return updated;
  } catch (err) {
    // Ignora robustamente erro P2025 (registro não encontrado)
    if (err.code === 'P2025') {
      warn(`⚠️ Não existe WhatsappMessage para wppMessageId: ${wppMessageId} (ACK ${ack}) — ignorando update.`);
      return null;
    }
    error('❌ Error updating WhatsappMessage ACK:', err);
    throw err;
  }
}

/**
 * Lista mensagens de uma sessão (whatsappSessionId)
 * @param {string} sessionId
 */
export async function listWhatsappMessagesBySession(sessionId) {
  log('Attempting to list WhatsappMessages for sessionId:', sessionId);
  if (!sessionId) {
    error('Validation failed for listWhatsappMessagesBySession: Missing sessionId.');
    throw new Error('Missing sessionId for listing WhatsappMessages.');
  }

  try {
    const messages = await prisma.whatsappMessage.findMany({
      where: { whatsappSessionId: sessionId },
      orderBy: { timestamp: 'asc' },
    });
    log('✅ Listed', messages.length, 'WhatsappMessages for sessionId:', sessionId);
    return messages;
  } catch (err) {
    error('❌ Error listing WhatsappMessages for sessionId:', err);
    throw err;
  }
}

/**
 * Busca uma mensagem por wppMessageId
 * @param {string} wppMessageId
 */
export async function findWhatsappMessageByWppId(wppMessageId) {
  log('Attempting to find WhatsappMessage by wppMessageId:', wppMessageId);

  if (!wppMessageId) {
    error('Validation failed for findWhatsappMessageByWppId: Missing wppMessageId.');
    throw new Error('Missing wppMessageId for finding WhatsappMessage.');
  }

  try {
    const message = await prisma.whatsappMessage.findUnique({
      where: { wppMessageId },
    });
    if (message) {
      log('✅ Found WhatsappMessage by wppMessageId:', wppMessageId);
    } else {
      log('⚠️ WhatsappMessage not found for wppMessageId:', wppMessageId);
    }
    return message;
  } catch (err) {
    error('❌ Error finding WhatsappMessage by wppMessageId:', err);
    throw err;
  }
}
