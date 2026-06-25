/**
 * backend/src/controllers/autoRepliesController.js
 * ---------------------------------------------------------------
 * Controladores para CRUD de Respostas Automáticas (Chatbot)
 * - listAutoReplies: GET    /api/auto‑replies
 * - createAutoReply:  POST   /api/auto‑replies
 * - updateAutoReply:  PATCH  /api/auto‑replies/:id
 * - deleteAutoReply:  DELETE /api/auto‑replies/:id
 *
 * Usa o prisma client exportado em ../prisma.js
 * ---------------------------------------------------------------
 */

import { prisma } from '../prisma.js';

/**
 * GET /api/auto‑replies
 * Lista todas as respostas automáticas do workspace do usuário
 */
export async function listAutoReplies(req, res) {
  try {
    // Se multi‑tenant, filtre por workspace: req.user.workspaceId
    const replies = await prisma.autoReply.findMany({
      where: { workspaceId: req.user.workspaceId },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: replies });
  } catch (err) {
    console.error('❌ [listAutoReplies]', err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * POST /api/auto‑replies
 * Cria uma nova resposta automática
 */
export async function createAutoReply(req, res) {
  const { trigger, response, status } = req.body;
  if (!trigger || !response) {
    return res.status(400).json({ error: 'Trigger e response são obrigatórios.' });
  }
  try {
    const newReply = await prisma.autoReply.create({
      data: {
        trigger,
        response,
        status,
        usedCount: 0,
        workspaceId: req.user.workspaceId,
        createdBy: req.user.id, // opcional: rastrear quem criou
      },
    });
    res.status(201).json({ success: true, data: newReply });
  } catch (err) {
    console.error('❌ [createAutoReply]', err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * PATCH /api/auto‑replies/:id
 * Atualiza uma resposta automática pelo ID
 */
export async function updateAutoReply(req, res) {
  const { id } = req.params;
  const { trigger, response, status } = req.body;

  if (!trigger || !response) {
    return res.status(400).json({ error: 'Trigger e response são obrigatórios.' });
  }

  try {
    const updatedReply = await prisma.autoReply.update({
      where: { id },
      data: { trigger, response, status },
    });
    res.json({ success: true, data: updatedReply });
  } catch (err) {
    console.error('❌ [updateAutoReply]', err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * DELETE /api/auto‑replies/:id
 * Exclui uma resposta automática pelo ID
 */
export async function deleteAutoReply(req, res) {
  const { id } = req.params;
  try {
    await prisma.autoReply.delete({
      where: { id },
    });
    res.json({ success: true });
  } catch (err) {
    console.error('❌ [deleteAutoReply]', err);
    res.status(500).json({ error: err.message });
  }
}
