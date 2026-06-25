// backend/src/controllers/whatsappSessionController.js

import * as whatsappSessionService from '../services/whatsappSessionService.js';
import { prisma } from '../prisma.js';


/**
 * Middleware: Garante que o usuário só acesse sessões que pertencem a ele.
 * Funciona tanto para rotas onde sessionId está em params quanto no body.
 */
export const checkSessionOwnership = async (req, res, next) => {
  const userId = req.user?.id;
  const sessionId = req.params.sessionId || req.body.sessionId;

  if (!userId) {
    return res.status(401).json({ message: 'Usuário não autenticado.' });
  }
  if (!sessionId) {
    return res.status(400).json({ message: 'sessionId é obrigatório na rota ou no body.' });
  }

  try {
    const session = await prisma.whatsappSession.findUnique({
      where: { id: sessionId },
      select: { userId: true }
    });
    if (!session) {
      return res.status(404).json({ message: 'Sessão não encontrada.' });
    }
    if (session.userId !== userId) {
      return res.status(403).json({ message: 'Acesso negado: sessão não pertence ao usuário.' });
    }
    next();
  } catch (error) {
    console.error('❌ Erro em checkSessionOwnership:', error);
    res.status(500).json({ message: 'Erro ao validar propriedade da sessão', error: error.message });
  }
};

/**
 * Cria (inicia) uma sessão WhatsApp via REST
 */
export async function createSession(req, res) {
  const userId = req.user?.id;
  const { sessionId } = req.body;

  if (!userId) {
    return res.status(401).json({ message: 'Usuário não autenticado.' });
  }
  if (!sessionId) {
    return res.status(400).json({ message: 'sessionId é obrigatório.' });
  }

  try {
    await whatsappSessionService.initWhatsappClientREST(userId, sessionId);
    res.json({
      message: `Sessão ${sessionId} iniciada com sucesso.`,
      sessionId,
      userId
    });
  } catch (error) {
    console.error('❌ Erro ao iniciar sessão:', error);
    res.status(500).json({ message: 'Erro ao iniciar sessão', error: error.message });
  }
}

/**
 * Encerra uma sessão
 */
export async function endSession(req, res) {
  const sessionId = req.params.sessionId || req.body.sessionId;
  if (!sessionId) {
    return res.status(400).json({ message: 'sessionId é obrigatório.' });
  }

  try {
    await whatsappSessionService.stopWhatsappClient(sessionId);
    res.json({ message: `Sessão ${sessionId} encerrada com sucesso.` });
  } catch (error) {
    console.error('❌ Erro ao encerrar sessão:', error);
    res.status(500).json({ message: 'Erro ao encerrar sessão', error: error.message });
  }
}

/**
 * Lista todas as sessões ativas do usuário
 */
export async function listSessions(req, res) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: 'Usuário não autenticado.' });
  }

  try {
    const sessions = await whatsappSessionService.listUserSessions(userId);
    res.json({ sessions });
  } catch (error) {
    console.error('❌ Erro ao listar sessões:', error);
    res.status(500).json({ message: 'Erro ao listar sessões', error: error.message });
  }
}

/**
 * Consulta o status de uma sessão específica
 */
export async function getStatus(req, res) {
  const sessionId = req.params.sessionId || req.body.sessionId;
  if (!sessionId) {
    return res.status(400).json({ message: 'sessionId é obrigatório.' });
  }

  try {
    const status = await whatsappSessionService.getSessionStatus(sessionId);
    res.json({ sessionId, status });
  } catch (error) {
    console.error('❌ Erro ao obter status:', error);
    res.status(500).json({ message: 'Erro ao obter status da sessão', error: error.message });
  }
}

/**
 * Retorna o QR armazenado para uma sessão
 */
export async function getQrCode(req, res) {
  const sessionId = req.params.sessionId || req.body.sessionId;
  if (!sessionId) {
    return res.status(400).json({ message: 'sessionId é obrigatório.' });
  }

  try {
    const qr = await whatsappSessionService.getStoredQr(sessionId);
    if (!qr) {
      return res.status(404).json({ message: 'QR Code não encontrado para esta sessão.' });
    }
    res.json({ sessionId, qr });
  } catch (error) {
    console.error('❌ Erro ao obter QR Code:', error);
    res.status(500).json({ message: 'Erro ao obter QR Code', error: error.message });
  }
}

/**
 * Reseta completamente uma sessão (destrói cliente, apaga storage)
 */
export async function resetSession(req, res) {
  const sessionId = req.params.sessionId || req.body.sessionId;
  if (!sessionId) {
    return res.status(400).json({ message: 'sessionId é obrigatório.' });
  }

  try {
    await whatsappSessionService.resetWhatsappSession(sessionId);
    res.json({ message: `Sessão ${sessionId} resetada com sucesso.` });
  } catch (error) {
    console.error('❌ Erro ao resetar sessão:', error);
    res.status(500).json({ message: 'Erro ao resetar sessão', error: error.message });
  }
}

/**
 * Retorna todas as sessões WhatsApp do usuário autenticado (para filtro/funções do frontend)
 * GET /api/whatsapp-sessions
 */
export async function getWhatsappSessions(req, res) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: 'Usuário não autenticado.' });
  }
  try {
    const sessions = await prisma.whatsappSession.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ sessions });
  } catch (error) {
    console.error('❌ Erro ao buscar sessões WhatsApp:', error);
    res.status(500).json({ message: 'Erro ao buscar sessões WhatsApp', error: error.message });
  }
}
