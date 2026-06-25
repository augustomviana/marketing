// backend/src/services/whatsappSessionService.js

/**
 * =============================================================================
 * Serviço de Sessão WhatsApp (Gerenciamento de WhatsAppClientManager)
 * =============================================================================
 * - Gerencia ciclo de vida dos clientes WhatsApp (instâncias WhatsAppClientManager).
 * - Inicializa handlers para eventos de QR code, status, erro, dados.
 * - Garante integração global via Maps (activeClients e store de clients puros).
 * - Exporta métodos para boot, reset, stop, status e integração REST/SOCKET.
 * - Registro do client no Map global ocorre apenas após inicialização com sucesso.
 * - Compatível com múltiplos módulos: sync contacts, automação, histórico etc.
 * =============================================================================
 */

import WhatsAppClientManager from './whatsAppClientManager.js';
import * as whatsappChatService from './whatsappChatService.js';
import * as whatsappMessageService from './whatsappMessageService.js';
import * as conversationService from './conversationService.js';
import {
  registerWhatsappClient // << Plug universal de registro do client puro (sessionStoreService)
} from './sessionStoreService.js';

import {
  invalidateSession,
  saveQrCode,
  listSessions as listSessionsFromDb,
  updateSessionState,
  loadSessionById,
  loadQrCode as loadQrFromDb,
  createSession as createDbSession
} from './sessionStoreService.js';

import jwt from 'jsonwebtoken';
import fs from 'fs-extra';
import path from 'path';

// Se usar Prisma para campaign resolver:
import { prisma } from '../prisma.js';

const JWT_SECRET = process.env.JWT_SECRET || 'seu_jwt_superseguro_aqui';
const isProd = process.env.NODE_ENV === 'production';

// Mapa dos managers ativos (multi-sessão, multi-user)
const activeClients = new Map();

function TRACE(...args) { if (!isProd) console.log('[TRACE:whatsappSessionService]', ...args); }
function log(...args) { console.log(`[WhatsappSessionService]`, ...args); }
function warn(...args) { console.warn(`[WhatsappSessionService]`, ...args); }
function error(...args) { console.error(`[WhatsappSessionService]`, ...args); }

// ======================== HANDLERS AUXILIARES ================================

function createQrHandler(userId, sessionId, socket = null) {
  return async (qrImage) => {
    await saveQrCode(sessionId, qrImage);
    log(`✅ QR code salvo para sessão ${sessionId}`);
    if (socket) {
      socket.emit('whatsapp-qr', { sessionId, qr: qrImage, status: 'QR' });
      socket.emit('whatsapp-status', { sessionId, status: 'QR' });
    }
  };
}

function createStatusHandler(userId, sessionId, socket = null) {
  return async (status) => {
    log(`[Status Event] userId=${userId} sessionId=${sessionId} novo status=${status}`);
    TRACE('handleStatusEvent chamado', { userId, sessionId, status });
    if (status === 'CONNECTED' || status === 'AUTHENTICATED') {
      await saveQrCode(sessionId, null); // Limpa QR do banco
      log(`✅ QR code limpo para sessão ${sessionId} ao conectar.`);
    }
    if (status === 'DISCONNECTED') {
      const manager = activeClients.get(sessionId);
      if (manager && manager.retryCount < manager.maxRetries) {
        log(`⚡ DISCONNECTED: Tentando reboot automático para sessão ${sessionId}`);
        manager.rebootClient().catch(err => error(`❌ Falha no reboot automático:`, err));
      }
    }
    await updateSessionState(sessionId, { status });
    if (socket) {
      socket.emit('whatsapp-status', { sessionId, status });
    }
  };
}

function createErrorHandler(userId, sessionId, socket = null) {
  return (err) => {
    const msg = err?.message?.slice(0, 100) || 'Falha inesperada no WhatsApp Client.';
    error(`🔥 [Handler Erro] userId=${userId} sessionId=${sessionId}:`, msg);
    if (socket) socket.emit('session-error', { sessionId, error: msg });
  };
}

function normalizeIncomingMessage(data) {
  const wppMessageId = data.wppMessageId || data.id?.id || "";
  let timestamp;
  if (typeof data.timestamp === "number") {
    timestamp = data.timestamp > 1e12 ? new Date(data.timestamp) : new Date(data.timestamp * 1000);
  } else if (data.timestamp) {
    timestamp = new Date(data.timestamp);
  } else {
    timestamp = new Date();
  }
  return {
    wppMessageId,
    from: data.from,
    to: data.to,
    body: data.body,
    type: data.type ?? 'chat',
    isFromMe: data.isFromMe,
    timestamp,
    whatsappSessionId: data.whatsappSessionId
  };
}

function createDataHandler(_userId, sessionId, chatService, _ignore, socket = null) {
  // ... (implementação original sem alterações)
  return async (eventType, data) => {
    try {
      TRACE('[DataHandler] Evento recebido', { eventType, sessionId, data });
      const session = await loadSessionById(sessionId);
      if (!session) throw new Error(`Sessão WhatsApp ${sessionId} não encontrada no DB.`);
      const userId = session.userId;

      if (eventType === 'chat' || eventType === 'chat_update') {
        await chatService.createOrUpdateChat(userId, data.chatId, data);
        if (socket) {
          socket.emit('chat-updated', { sessionId, chatId: data.chatId });
        }
        return;
      }

      if (eventType === 'message' || eventType === 'message_create') {
        const normalizedMessage = normalizeIncomingMessage(data);

        if (!normalizedMessage.whatsappSessionId) {
          normalizedMessage.whatsappSessionId = sessionId;
          warn('⚠️ whatsappSessionId ausente, atribuído pelo handler:', sessionId);
        }
        if (!normalizedMessage.wppMessageId) {
          warn('⚠️ Mensagem recebida sem wppMessageId, ignorando salvamento em WhatsappMessage.', normalizedMessage);
        } else if (!normalizedMessage.from || !normalizedMessage.to || !normalizedMessage.body) {
          warn('⚠️ Campos obrigatórios ausentes na mensagem recebida:', normalizedMessage);
        } else {
          try {
            await whatsappMessageService.saveWhatsappMessage(normalizedMessage);
            log('✅ Mensagem bruta salva na tabela WhatsappMessage:', normalizedMessage.wppMessageId);
          } catch (saveErr) {
            error('🔥 Erro ao salvar WhatsappMessage bruta:', saveErr, normalizedMessage);
          }
        }

        const { message: savedMessage, conversation: updatedConversation } =
          await conversationService.processIncomingWhatsappMessage(userId, normalizedMessage);

        if (socket) {
          socket.emit('new-message', { sessionId, message: savedMessage, conversation: updatedConversation });
        }
        return;
      }

      if (eventType === 'message_ack') {
        if (!data.wppMessageId) {
          warn('⚠️ Evento message_ack recebido sem wppMessageId, ignorando update.', data);
        } else {
          await whatsappMessageService.updateWhatsappMessageAck(data.wppMessageId, data.ack);
          if (socket) {
            socket.emit('message-ack-updated', { sessionId, wppMessageId: data.wppMessageId, ack: data.ack });
          }
        }
        return;
      }

      warn(`[DataHandler] Evento desconhecido ignorado: ${eventType}`);
    } catch (err) {
      error(`🔥 [DataHandler] Erro geral ao processar ${eventType}:`, err);
    }
  };
}

// ================== CORE: INICIALIZAÇÃO E REGISTRO DO CLIENT ==================

async function _initWhatsappClientSocketIO_Internal(userId, sessionId, socket) {
  TRACE('_initWhatsappClientSocketIO_Internal chamado', { userId, sessionId });

  if (activeClients.has(sessionId)) {
    warn(`⚠️ Cliente já ativo para sessão: ${sessionId}`);
    const existingManager = activeClients.get(sessionId);
    // Se já existe e está conectado, apenas emite o status atual
    if (existingManager && (existingManager.getStatus() === 'CONNECTED' || existingManager.getStatus() === 'AUTHENTICATED')) {
        if(socket) socket.emit('whatsapp-status', { sessionId, status: existingManager.getStatus() });
    }
    return;
  }

  const eventHandlers = {
    qrHandler: createQrHandler(userId, sessionId, socket),
    statusHandler: createStatusHandler(userId, sessionId, socket),
    errorHandler: createErrorHandler(userId, sessionId, socket),
    dataHandler: createDataHandler(userId, sessionId, whatsappChatService, undefined, socket)
  };

  log(`🟢 Criando WhatsAppClientManager para sessão ${sessionId}`);
  const manager = new WhatsAppClientManager(sessionId, eventHandlers, userId);

  try {
    // ✅ CORREÇÃO: Inicializa o manager PRIMEIRO.
    await manager.initializeClient();

    // ✅ CORREÇÃO: Registra o manager no mapa SÓ APÓS o sucesso da inicialização.
    activeClients.set(sessionId, manager);
    log(`✅ Manager para sessão ${sessionId} inicializado e ativo.`);

    if (manager.client) {
      registerWhatsappClient(sessionId, manager.client);
      log(`✅ Client puro registrado globalmente para sessão ${sessionId}.`);
    } else {
      warn(`[WARN] Nenhum client puro registrado para sessão ${sessionId} após initializeClient.`);
    }

    log(`✅ Inicialização concluída para sessão ${sessionId}.`);
  } catch (err) {
    // Não precisa de activeClients.delete(sessionId) aqui, pois ele só é adicionado em caso de sucesso.
    error(`❌ Falha crítica na inicialização da sessão ${sessionId}:`, err.message);
    if (socket) {
      socket.emit('session-error', { sessionId, error: `Falha ao inicializar a sessão: ${err.message}` });
    }
  }
}

// ✅ CORREÇÃO: Implementação da função que estava faltando.
async function _initWhatsappClientREST_Internal(userId, sessionId) {
    TRACE('_initWhatsappClientREST_Internal chamado', { userId, sessionId });

    if (activeClients.has(sessionId)) {
      warn(`⚠️ Cliente já ativo para sessão: ${sessionId} (REST)`);
      return;
    }
  
    const eventHandlers = {
      qrHandler: createQrHandler(userId, sessionId, null), // Sem socket para REST
      statusHandler: createStatusHandler(userId, sessionId, null),
      errorHandler: createErrorHandler(userId, sessionId, null),
      dataHandler: createDataHandler(userId, sessionId, whatsappChatService, undefined, null)
    };
  
    log(`🟢 Criando WhatsAppClientManager para sessão ${sessionId} (REST)`);
    const manager = new WhatsAppClientManager(sessionId, eventHandlers, userId);
  
    try {
      await manager.initializeClient();
      activeClients.set(sessionId, manager); // Registra após sucesso
      log(`✅ Manager para sessão ${sessionId} inicializado e ativo (REST).`);
  
      if (manager.client) {
        registerWhatsappClient(sessionId, manager.client);
        log(`✅ Client puro registrado globalmente para sessão ${sessionId} (REST).`);
      } else {
        warn(`[WARN] Nenhum client puro registrado para sessão ${sessionId} após initializeClient (REST).`);
      }
  
      log(`✅ Inicialização REST concluída para sessão ${sessionId}.`);
      return manager;
    } catch (err) {
      error(`❌ Falha crítica na inicialização REST da sessão ${sessionId}:`, err.message);
      throw err; // Lança o erro para o chamador saber que falhou.
    }
}

// ========================== MÉTODOS DE STATUS, RESET ETC =======================
// ... (Nenhuma alteração necessária nesta seção, as funções originais estão corretas)
export async function getSessionStatusByUserId(userId) {
    const sessions = await listUserSessions(userId);
    if (!sessions || sessions.length === 0) return 'DISCONNECTED';
    const session = sessions.find(s => s.valid !== false) || sessions[0];
    if (!session || !session.id) return 'DISCONNECTED';
    const manager = activeClients.get(session.id);
    if (manager) return manager.getStatus();
    return session.status || 'DISCONNECTED';
}
  
export async function getManagerStatus(userId) {
    const sessions = await listUserSessions(userId);
    if (!sessions || sessions.length === 0) return 'DISCONNECTED';
    const session = sessions.find(s => s.valid !== false) || sessions[0];
    if (!session || !session.id) return 'DISCONNECTED';
    const manager = activeClients.get(session.id);
    if (!manager) return 'DISCONNECTED';
    return manager.getStatus();
}
  
export async function stopWhatsappClient(sessionId) {
    TRACE('stopWhatsappClient chamado', { sessionId });
    const manager = activeClients.get(sessionId);
    if (manager) {
      await manager.destroyClient();
      activeClients.delete(sessionId);
      log(`✅ Cliente para sessão ${sessionId} parado e removido.`);
    }
    await invalidateSession(sessionId);
}
  
export async function resetWhatsappSession(sessionId) {
    TRACE('resetWhatsappSession chamado', { sessionId });
    await stopWhatsappClient(sessionId);
  
    try {
      const authPath = path.resolve(process.cwd(), '.wwebjs_auth', `session-${sessionId}`);
      await fs.remove(authPath);
      log(`✅ Pasta de autenticação para sessão ${sessionId} removida.`);
    } catch (fsErr) {
      error(`❌ Erro ao remover a pasta de autenticação:`, fsErr);
    }
}
  
export function getSessionStatus(sessionId) {
    TRACE('getSessionStatus chamado', { sessionId });
    const manager = activeClients.get(sessionId);
    if (manager) return manager.getStatus();
    return 'DISCONNECTED';
}
  
export async function listUserSessions(userId) {
    TRACE('listUserSessions chamado', { userId });
    const result = await listSessionsFromDb(userId);
    console.log('[DEBUG:listUserSessions] Sessoes encontradas para userId', userId, '->', JSON.stringify(result, null, 2));
    return result;
}
  
export async function getStoredQr(sessionId) {
    TRACE('getStoredQr chamado', { sessionId });
    const manager = activeClients.get(sessionId);
  
    if (manager && manager.getStatus() === 'CONNECTED') {
      log(`✅ Sessão ${sessionId} já conectada. Nenhum QR necessário.`);
      return null;
    }
  
    const memoryQr = manager?.getLastQrCode();
    if (memoryQr) {
      log(`✅ QR code retornado da memória para sessão ${sessionId}.`);
      return memoryQr;
    }
  
    log(`ℹ️ Nenhum QR em memória. Buscando no banco para sessão ${sessionId}.`);
    return loadQrFromDb(sessionId);
}
  
export async function getSessionMetadata(sessionId) {
    TRACE('getSessionMetadata chamado', { sessionId });
    const session = await loadSessionById(sessionId);
    if (!session) {
      warn(`[WARN] Nenhuma sessão encontrada para sessionId=${sessionId}.`);
      return undefined;
    }
    return {
      sessionId: session.id,
      owner: session.userId,
      status: session.status,
      valid: session.valid,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    };
}
  
export async function createOrGetSessionForUser(userId) {
    TRACE('createOrGetSessionForUser chamado', { userId });
    const session = await createDbSession(userId);
    if (!session || !session.id) {
      throw new Error(`Não foi possível criar/buscar sessão para userId=${userId}`);
    }
    TRACE('createOrGetSessionForUser retornou', { sessionId: session.id, status: session.status });
    return session;
}
  
export async function getActiveSessionForUser(userId) {
  console.log('[DEBUG:getActiveSessionForUser] Procurando sessões para userId:', userId);
  const sessions = await listUserSessions(userId);
  console.log('[DEBUG:getActiveSessionForUser] Resultado de listUserSessions:', JSON.stringify(sessions, null, 2));
  if (!sessions || sessions.length === 0) {
    console.warn('[DEBUG:getActiveSessionForUser] Nenhuma sessão encontrada para userId:', userId);
    return null;
  }
  const activeSession = sessions.find(s =>
    s.valid !== false &&
    (s.status === 'CONNECTED' || s.status === 'AUTHENTICATED')
  ) || sessions[0];
  console.log('[DEBUG:getActiveSessionForUser] Sessão ativa retornada:', activeSession);
  return activeSession;
}

// ===================== MÉTODOS DE INICIALIZAÇÃO (REST/SOCKET) =================
export async function initWhatsappClientSocketIO(userId, sessionId, socket) {
  TRACE('initWhatsappClientSocketIO chamado', { userId, sessionId });
  return _initWhatsappClientSocketIO_Internal(userId, sessionId, socket);
}

export async function initWhatsappClientREST(userId, sessionId) {
  TRACE('initWhatsappClientREST chamado', { userId, sessionId });
  return _initWhatsappClientREST_Internal(userId, sessionId);
}

// ======================= TOKEN DE SOCKET.IO (AUTENTICAÇÃO) ====================
export async function verifySocketToken(token) {
    //... (implementação original sem alterações)
    TRACE('verifySocketToken chamado', { token: typeof token === 'string' ? token.slice(0, 8) + '...' : '' });
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        log("✅ verifySocketToken: Token verificado:", decoded?.user?.id);
        return decoded?.user || null;
    } catch (err) {
        error("❌ verifySocketToken: Erro ao verificar JWT:", err.message);
        return null;
    }
}

// ================ ACESSO DIRETO AO MANAGER (SEMPRE SAFE) =====================
export function getActiveClient(sessionId) {
  return activeClients.get(sessionId) || null;
}

// ======================= FUNÇÕES DE ENVIO DE MENSAGEM ========================

/**
 * ✅ CORREÇÃO: Normaliza um número de telefone para o formato ID do WhatsApp (@c.us).
 * Esta é a correção da causa raiz para o erro "Evaluation failed: b".
 * @param {string} number - O número de telefone a ser normalizado.
 * @returns {string} - O número no formato ID do WhatsApp.
 */
function normalizePhoneNumber(number) {
    if (!number || typeof number !== 'string') {
        warn(`Tentativa de normalizar número inválido:`, number);
        return null;
    }
    // Remove todos os caracteres não numéricos.
    const cleanNumber = number.replace(/\D/g, '');

    // Garante que o sufixo @c.us não seja duplicado.
    if (cleanNumber.endsWith('@c.us')) {
      return cleanNumber;
    }
    
    return `${cleanNumber}@c.us`;
}

/**
 * ✅ FUNÇÃO AUXILIAR para remover o dígito 9 após o DDD
 * Ex: 41991418675 -> 4191418675
 */
function removeNineAfterDDD(number) {
  return number.replace(/^(\d{2})(9)(\d{8})$/, "$1$3");
}

/**
 * Envia uma mensagem via WhatsApp pelo manager ativo da sessão.
 * - Se falhar ao enviar usando o número informado, tenta fallback removendo o dígito 9 (se padrão brasileiro e aplicável).
 * @param {string} sessionId - ID da sessão WhatsApp (obrigatório)
 * @param {string} to - Número/ID do destinatário (obrigatório)
 * @param {string} body - Texto da mensagem a ser enviada (obrigatório)
 * @returns {Promise<{success: boolean, error?: string, messageId?: string, triedFallback?: boolean}>}
 */
export async function sendMessage(sessionId, to, body) {
  console.log('[WhatsappSessionService][sendMessage] Tentando enviar mensagem via WhatsApp:', {
    sessionId,
    to,
    body,
    timestamp: new Date().toISOString()
  });

  const manager = activeClients.get(sessionId);
  if (!manager) {
    const errorMsg = `[sendMessage] Nenhum manager ativo para a sessão ${sessionId}`;
    console.error(errorMsg);
    return { success: false, error: errorMsg };
  }

  // ✅ MELHORIA: Verifica o status do manager antes de tentar o envio.
  const status = manager.getStatus();
  if (status !== 'CONNECTED' && status !== 'AUTHENTICATED') {
    const errorMsg = `[sendMessage] Sessão ${sessionId} não está conectada. Status: ${status}`;
    console.error(errorMsg);
    return { success: false, error: errorMsg };
  }

  try {
    // Primeira tentativa: número original
    let normalizedTo = normalizePhoneNumber(to);
    if (!normalizedTo) throw new Error(`Número de destinatário inválido: ${to}`);

    try {
      const messageResult = await manager.sendMessage(normalizedTo, body);
      console.log(`[sendMessage] Mensagem enviada para ${normalizedTo} via sessão ${sessionId}.`);
      return { success: true, messageId: messageResult.id?.id || messageResult.id, triedFallback: false };
    } catch (err) {
      // Verifica se o erro pode ser relacionado ao dígito 9 a mais
      const cleanNumber = to.replace(/\D/g, '');
      if (/^(\d{2})9\d{8}$/.test(cleanNumber)) {
        const fallbackNumber = removeNineAfterDDD(cleanNumber);
        const fallbackNormalized = normalizePhoneNumber(fallbackNumber);
        try {
          const messageResult = await manager.sendMessage(fallbackNormalized, body);
          console.warn(`[sendMessage] Fallback removendo 9: Mensagem enviada para ${fallbackNormalized} via sessão ${sessionId}.`);
          return { success: true, messageId: messageResult.id?.id || messageResult.id, triedFallback: true };
        } catch (fallbackErr) {
          console.error(`[sendMessage] Fallback também falhou para ${fallbackNormalized}:`, fallbackErr);
          throw fallbackErr;
        }
      }
      throw err; // Se não foi erro relacionado ao 9, lança original
    }
  } catch (err) {
    console.error(`[sendMessage] Erro ao enviar mensagem via sessão ${sessionId}:`, err);
    return { success: false, error: err.message };
  }
}

/**
 * =============================================================================
 * ✅ NOVO: getWhatsappClientBySession
 * -----------------------------------------------------------------------------
 * - Retorna o client WhatsApp puro vinculado ao sessionId fornecido.
 * - Usado por serviços que precisam manipular chats, grupos ou contatos diretamente.
 * - Garante retorno seguro: null se não encontrado.
 * =============================================================================
 * @param {string} sessionId
 * @returns {object|null} Instância do client puro ou null.
 */
export function getWhatsappClientBySession(sessionId) {
  const manager = getActiveClient(sessionId);
  if (manager && manager.client) {
    return manager.client;
  }
  return null;
}
// ============================================================================
// NOVO: Resolver Sessão WhatsApp com Lógica Híbrida
// ============================================================================

/**
 * Resolve qual sessão WhatsApp usar para uma campanha
 * Implementa estratégia híbrida: novo campo → fallback legado
 */
export async function resolveWhatsappSessionForCampaign(campaignId) {
  console.log(`[SessionResolver] Resolvendo sessão para Campaign ID: ${campaignId}`);
  
  try {
    // 1. Buscar campanha
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId }
    });
    
    if (!campaign) {
      throw new Error(`Campaign não encontrada (id=${campaignId})`);
    }

    // 2. ESTRATÉGIA 1: Usar sessão direta da campanha (NOVO)
    if (campaign.whatsappSessionId) {
      console.log(`[SessionResolver] 🔍 Verificando sessão direta: ${campaign.whatsappSessionId}`);
      
      const directSession = await prisma.whatsappSession.findUnique({
        where: { id: campaign.whatsappSessionId }
      });
      
      if (directSession && directSession.status === 'CONNECTED' && directSession.valid) {
        console.log(`[SessionResolver] ✅ DIRECT_SESSION: Usando sessão direta: ${directSession.id}`);
        return {
          sessionId: directSession.id,
          userId: directSession.userId,
          method: 'DIRECT_SESSION',
          fallbackUsed: false
        };
      }
    }

    // 3. ESTRATÉGIA 2: Fallback para owner
    const ownerId = campaign.ownerId;
    if (ownerId) {
      console.log(`[SessionResolver] 🔄 FALLBACK: Tentando sessão do owner: ${ownerId}`);
      
      const ownerSession = await getActiveSessionForUser(ownerId);
      if (ownerSession && ownerSession.id) {
        console.log(`[SessionResolver] ✅ OWNER_SESSION: Usando sessão do owner: ${ownerSession.id}`);
        return {
          sessionId: ownerSession.id,
          userId: ownerSession.userId || ownerId,
          method: 'OWNER_SESSION',
          fallbackUsed: true
        };
      }
    }

    // 4. Nenhuma sessão encontrada
    console.error(`[SessionResolver] ❌ Nenhuma sessão WhatsApp ativa encontrada para Campaign ${campaignId}`);
    return null;
    
  } catch (error) {
    console.error(`[SessionResolver] 🔥 Erro ao resolver sessão:`, error);
    throw error;
  }
}

/**
 * Log de auditoria para monitoramento
 */
export async function logSessionResolution(campaignId, leadId, result, success = true) {
  try {
    await prisma.campaignLog.create({
      data: {
        campaign_id: campaignId,
        lead_id: leadId,
        action: 'session_resolution',
        payload: {
          method: result?.method || 'FAILED',
          sessionId: result?.sessionId || null,
          fallbackUsed: result?.fallbackUsed || false,
          success,
          timestamp: new Date().toISOString()
        }
      }
    });
  } catch (logError) {
    console.error('[SessionResolver] Erro ao salvar log:', logError);
  }
}
