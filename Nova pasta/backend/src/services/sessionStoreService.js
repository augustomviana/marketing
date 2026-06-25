// backend/src/services/sessionStoreService.js

import { prisma } from '../prisma.js';

/**
 * =============================================================================
 * ✅ Serviço Central de Sessão e Store de Clients WhatsApp
 * -----------------------------------------------------------------------------
 * Responsável por:
 * - Gerenciar sessões WhatsApp do usuário no banco de dados (Prisma).
 * - Armazenar e expor instâncias vivas do client WhatsApp-web.js por sessionId.
 * - Permitir integração de módulos avançados (extração, sync, automação, etc).
 * =============================================================================
 */

function TRACE(...args) { console.log('[TRACE:sessionStoreService]', ...args); }

// Store global para clients WhatsApp ativos (memória, por sessionId)
const whatsappClients = new Map();

const STATUS_CONECTADO = 'CONNECTED';
const STATUS_INICIALIZANDO = 'INITIALIZING';
const STATUS_INVALIDO = 'INVALID';
const STATUS_DESCONECTADO = 'DISCONNECTED';

function log(...args) { console.log(`[SessionStoreService]`, ...args); }
function warn(...args) { console.warn(`[SessionStoreService]`, ...args); }
function error(...args) { console.error(`[SessionStoreService]`, ...args); }

/**
 * Cria uma sessão WhatsApp para o usuário caso não exista, ou retorna a existente (sempre válida)
 */
async function createSession(userId) {
  TRACE('createSession chamado', { userId });
  log(`Procurando ou criando sessão para usuário: ${userId}`);

  // Garantia extra: userId precisa ser ID de User, nunca sessionId
  if (!userId || typeof userId !== 'string' || userId.length < 8) {
    throw new Error('userId inválido para criar sessão WhatsApp');
  }

  // Busca uma sessão ativa existente
  let session = await prisma.whatsappSession.findFirst({
    where: {
      userId,
      valid: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  // Se já existe, retorna
  if (session) {
    TRACE('Sessão já existe', { sessionId: session.id, status: session.status });
    return session;
  }

  // Tenta criar uma nova sessão
  try {
    session = await prisma.whatsappSession.create({
      data: {
        userId,
        status: STATUS_INICIALIZANDO,
        valid: true,
      }
    });
    return session;
  } catch (e) {
    error(`🔥🔥🔥 FALHA CRÍTICA AO CRIAR SESSÃO NO BANCO PARA O USER ${userId}.`);
    error('ERRO DETALHADO DO PRISMA:', e); // Isso vai nos mostrar o erro exato!
    return null; // Retorna nulo para que o serviço de cima possa tratar o erro
  }
}

/**
 * Busca uma sessão por userId e sessionId. Se não existe, cria.
 */
async function findOrCreateSessionById(userId, sessionId) {
  TRACE('findOrCreateSessionById chamado', { userId, sessionId });

  if (!userId || typeof userId !== 'string' || userId.length < 8) {
    throw new Error('userId inválido para buscar/criar sessão');
  }

  let session = await prisma.whatsappSession.findUnique({
    where: { id: sessionId },
  });

  if (session && session.userId === userId) {
    return session;
  }

  // Se não existe, cria uma nova sessão para este user
  return createSession(userId);
}

/**
 * Carrega uma sessão por ID.
 */
async function loadSession(sessionId) {
  TRACE('loadSession chamado', { sessionId });
  const session = await prisma.whatsappSession.findUnique({
    where: { id: sessionId },
  });
  if (!session) {
    warn(`[loadSession] Sessão não encontrada: ${sessionId}`);
    return null;
  }
  return session;
}
const loadSessionById = loadSession;

/**
 * Atualiza estado/campos de uma sessão (parcialmente).
 */
async function updateSessionState(sessionId, dataToUpdate) {
  TRACE('updateSessionState chamado', { sessionId, dataToUpdate });
  const session = await prisma.whatsappSession.update({
    where: { id: sessionId },
    data: dataToUpdate,
  });
  return session;
}

/**
 * Marca uma sessão como inválida.
 */
async function invalidateSession(sessionId) {
  TRACE('invalidateSession chamado', { sessionId });
  await prisma.whatsappSession.update({
    where: { id: sessionId },
    data: {
      valid: false,
      status: STATUS_INVALIDO,
    },
  });
}

/**
 * Deleta uma sessão do banco.
 */
async function deleteSession(sessionId) {
  TRACE('deleteSession chamado', { sessionId });
  await prisma.whatsappSession.delete({
    where: { id: sessionId },
  });
}

/**
 * Lista todas as sessões WhatsApp de um usuário.
 */
async function listSessions(userId) {
  TRACE('listSessions chamado', { userId });

  if (!userId || typeof userId !== 'string' || userId.length < 8) {
    throw new Error('userId inválido para listar sessões');
  }

  const sessions = await prisma.whatsappSession.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });
  return sessions;
}

/**
 * Salva o QR code da sessão.
 */
async function saveQrCode(sessionId, qrCode) {
  TRACE('saveQrCode chamado', { sessionId, qrCodePresente: !!qrCode });
  await prisma.whatsappSession.update({
    where: { id: sessionId },
    data: { qrCode },
  });
}

/**
 * Carrega o QR code salvo da sessão.
 */
async function loadQrCode(sessionId) {
  TRACE('loadQrCode chamado', { sessionId });
  const session = await prisma.whatsappSession.findUnique({
    where: { id: sessionId },
    select: { qrCode: true },
  });
  return session?.qrCode || null;
}

/**
 * Registra (ou substitui) o client WhatsApp real na store global, 
 * permitindo acesso seguro e singleton por sessionId.
 * - Use SEMPRE que um client WhatsApp-web.js for inicializado para uma sessão.
 * - Isso garante que módulos como sincronização, automação e extração 
 *   usem o mesmo client vivo da sessão (evita múltiplas conexões duplicadas!).
 */
function registerWhatsappClient(sessionId, client) {
  if (!sessionId || !client) {
    warn('registerWhatsappClient: sessionId ou client inválido');
    return;
  }
  whatsappClients.set(sessionId, client);
  TRACE('registerWhatsappClient chamado', { sessionId, clientSet: true });
}

/**
 * Recupera o client WhatsApp real vinculado a uma sessionId (ou null se não existir).
 */
function getWhatsappClientBySessionId(sessionId) {
  return whatsappClients.get(sessionId) || null;
}

export {
  createSession,
  findOrCreateSessionById,
  loadSession,
  loadSessionById,
  updateSessionState,
  invalidateSession,
  deleteSession,
  listSessions,
  saveQrCode,
  loadQrCode,
  // Store de clients WhatsApp:
  registerWhatsappClient,
  getWhatsappClientBySessionId,
};
