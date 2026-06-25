/**
 * =============================================================================
 * backend/src/controllers/leadTagController.js
 * -----------------------------------------------------------------------------
 * Controlador HTTP para TAGs de LEAD (pivot N:N via LeadTag).
 *
 * ENDPOINTS (montados em /api/leads no arquivo de rotas):
 * - GET    /:id/tags                → listLeadTags
 * - POST   /:id/tags                → addTagToLead      (body: { name })
 * - DELETE /:id/tags/:tagId         → removeTagFromLead
 *
 * CARACTERÍSTICAS:
 * - Respostas enxutas, no padrão do projeto.
 * - Erros tratados com status apropriados e mensagem clara.
 * - Idempotência: POST não duplica vínculo (garantido no service/upsert).
 * - Emissão Socket.IO opcional (evento: "lead:tags-updated") se io estiver disponível.
 *
 * COMPATIBILIDADE:
 * - NÃO altera endpoints/fluxos legados.
 * - Reutiliza middlewares existentes (ex.: autenticação/JWT) — assume req.user.
 * =============================================================================
 */

import {
    listLeadTags as svcList,
    addTagToLead as svcAdd,
    removeTagFromLead as svcRemove,
  } from '../services/leadTagService.js';
  
  /** Helper: envia erro em formato consistente */
  function sendError(res, status, message, details) {
    return res.status(status).json({
      error: true,
      message,
      ...(details ? { details: String(details) } : {}),
    });
  }
  
  /** Helper: obtém Socket.IO de forma segura, sem acoplamento a implementações */
  function getIo(req) {
    // Padrões comuns no projeto:
    // - app.set('io', io) em src/socket.js ou src/server.js
    // - global.io (fallback)
    return req?.app?.get?.('io') || global?.io || null;
  }
  
  /** Helper: emite evento de atualização de tags do lead (se io existir) */
  function emitTagsUpdated(req, leadId, userId) {
    try {
      const io = getIo(req);
      if (!io) return;
      const payload = { leadId: Number(leadId), userId: userId ?? null, at: new Date().toISOString() };
      io.emit('lead:tags-updated', payload);
    } catch (_) {
      // Nunca falhe a request por causa de socket
    }
  }
  
  /**
   * GET /api/leads/:id/tags
   * Lista tags de um lead.
   */
  export async function listLeadTags(req, res) {
    try {
      const leadId = Number(req.params.id);
      if (!Number.isFinite(leadId)) {
        return sendError(res, 400, 'Parâmetro :id inválido.');
      }
  
      // (Opcional) autorização baseada em req.user/roles pode ser aplicada aqui
      const items = await svcList(leadId);
      return res.status(200).json(items);
    } catch (err) {
      console.error('[leadTagController:listLeadTags] erro:', err);
      return sendError(res, 500, 'Erro ao listar tags do lead.', err?.message);
    }
  }
  
  /**
   * POST /api/leads/:id/tags
   * Body: { name: string }
   * Adiciona/associa uma tag (criando se necessário) ao lead.
   */
  export async function addTagToLead(req, res) {
    try {
      const leadId = Number(req.params.id);
      if (!Number.isFinite(leadId)) {
        return sendError(res, 400, 'Parâmetro :id inválido.');
      }
  
      const { name } = req.body || {};
      if (!name || typeof name !== 'string') {
        return sendError(res, 400, 'Campo "name" é obrigatório (string).');
      }
  
      // (Opcional) autorização baseada em req.user/roles pode ser aplicada aqui
      const tag = await svcAdd(leadId, name);
  
      // Emite evento não-bloqueante
      emitTagsUpdated(req, leadId, req.user?.id);
  
      // 201 Created, retornando a tag associada
      return res.status(201).json(tag);
    } catch (err) {
      console.error('[leadTagController:addTagToLead] erro:', err);
      // Erros de validação do service
      const msg = String(err?.message || '');
      if (msg.includes('vazio') || msg.includes('inválido')) {
        return sendError(res, 400, msg);
      }
      return sendError(res, 500, 'Erro ao adicionar tag ao lead.', err?.message);
    }
  }
  
  /**
   * DELETE /api/leads/:id/tags/:tagId
   * Remove o vínculo da tag com o lead (não apaga a Tag global).
   */
  export async function removeLeadTag(req, res) {
    try {
      const leadId = Number(req.params.id);
      const tagId = String(req.params.tagId || '');
  
      if (!Number.isFinite(leadId)) {
        return sendError(res, 400, 'Parâmetro :id inválido.');
      }
      if (!tagId) {
        return sendError(res, 400, 'Parâmetro :tagId é obrigatório.');
      }
  
      // (Opcional) autorização baseada em req.user/roles pode ser aplicada aqui
      await svcRemove(leadId, tagId);
  
      // Emite evento não-bloqueante
      emitTagsUpdated(req, leadId, req.user?.id);
  
      // 200 OK com payload simples (padrão do projeto usa JSON)
      return res.status(200).json({ removed: true });
    } catch (err) {
      console.error('[leadTagController:removeLeadTag] erro:', err);
      return sendError(res, 500, 'Erro ao remover tag do lead.', err?.message);
    }
  }
  
  /**
   * Export agrupado (conveniência para rotas)
   */
  export default {
    listLeadTags,
    addTagToLead,
    removeLeadTag,
  };
  