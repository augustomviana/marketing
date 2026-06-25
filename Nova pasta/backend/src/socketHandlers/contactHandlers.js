//backend/src/socketHandlers/contactHandlers.js

/**
 * =============================================================================
 * ✅ Handlers de Contatos (Socket.IO) – Multi-Tenant Seguro (userId + workspaceId)
 * -----------------------------------------------------------------------------
 * - Todas as operações usam userId E workspaceId explícitos.
 * - Garante isolamento por workspace, evita acesso cruzado e bug de concorrência.
 * - Conecta-se apenas à sessão WhatsApp ativa do usuário e workspace atual.
 *
 * ATUALIZAÇÃO NÃO-INTRUSIVA
 * - Enriquecimento de payload com normalização de telefone (opcional):
 *     • _phoneNormalized: string (compat c/ legado: remove @c.us; 1º candidato BR)
 *     • _phoneCandidates: string[] (candidatos E.164 gerados p/ BR)
 *     • _phoneE164Guess: string|null (primeiro candidato; “palpite”)
 * - Esses campos são prefixados com "_" para **não colidir** com o schema atual.
 * - Os services legados podem ignorar sem quebrar contrato.
 * =============================================================================
 */

import { normalizeCandidates, normalizeNumber } from '../utils/normalizeNumber.js';

export function registerContactHandlers(io, socket, services) {
  const { contactService } = services;
  const userId = socket.user.id;
  const workspaceId = socket.user.workspaceId; // NOVO: Multi-tenant seguro

  if (!workspaceId) {
    // Impede listeners inseguros
    socket.emit('contact:error', { error: 'Workspace não identificado. Acesso negado.' });
    return;
  }

  console.log(`✅ [Socket] Registered ContactHandlers para userId=${userId} workspaceId=${workspaceId}`);

  // Helper para broadcast apenas para o usuário dono (ex: em rooms privadas)
  const emitToUser = (event, payload) => io.to(userId).emit(event, payload);

  /**
   * Criação de contato
   * data esperado: { name, phoneNumber, ... }
   * - Mantida a lógica original; apenas enriquecemos o payload com campos auxiliares.
   */
  socket.on('contact:create', async (data) => {
    try {
      if (!data?.name || !data?.phoneNumber) {
        return socket.emit('contact:error', { error: 'Nome e telefone obrigatórios.' });
      }

      // Enriquecimento NÃO-INTRUSIVO (não altera campo obrigatório existente)
      let _phoneCandidates = [];
      let _phoneE164Guess = null;
      let _phoneNormalized = null;

      try {
        _phoneCandidates = normalizeCandidates(data.phoneNumber, "BR");
        _phoneE164Guess = _phoneCandidates[0] || null;
        _phoneNormalized = normalizeNumber(data.phoneNumber);
      } catch (e) {
        // Se der erro de normalização, seguimos sem travar o fluxo
        console.warn('[contact:create] Falha na normalização de telefone:', e?.message || e);
      }

      // Busca sessionId ativa do user (ajuste se usar workspace-session)
      const sessionId = await contactService.getLatestSessionId(userId);
      if (!sessionId) {
        return socket.emit('contact:error', { error: 'Usuário não possui sessão WhatsApp ativa.' });
      }

      const novoContato = await contactService.addOrUpdateUserContact(
        userId,
        workspaceId,
        {
          ...data,              // <- mantém exatamente o que o front envia (legado)
          sessionId,            // <- mantém legado
          // Campos auxiliares (services podem ignorar se não suportarem)
          _phoneNormalized,
          _phoneCandidates,
          _phoneE164Guess
        }
      );

      emitToUser('contact:created', novoContato);
      // (Opcional) Log/auditoria via outro evento
    } catch (err) {
      console.error('🔥 [contact:create] Erro:', err);
      socket.emit('contact:error', { error: err.message });
    }
  });

  /**
   * Listar contatos (pode aceitar filtros no data)
   * data: { ...filtros }
   */
  socket.on('contact:list', async (data = {}) => {
    try {
      // Agora lista todos os contatos do workspace, não só do userId
      const result = await contactService.listWorkspaceContacts(workspaceId, data);
      socket.emit('contact:list', result);
    } catch (err) {
      console.error('🔥 [contact:list] Erro:', err);
      socket.emit('contact:error', { error: err.message });
    }
  });

  /**
   * Atualizar contato
   * data esperado: { id, ...dados }
   * - Mantém a chamada legada e adiciona enriquecimento NÃO-INTRUSIVO como no create.
   */
  socket.on('contact:update', async (data) => {
    try {
      if (!data?.id) {
        return socket.emit('contact:error', { error: 'ID do contato é obrigatório.' });
      }

      let _phoneCandidates = [];
      let _phoneE164Guess = null;
      let _phoneNormalized = null;

      try {
        if (data.phoneNumber) {
          _phoneCandidates = normalizeCandidates(data.phoneNumber, "BR");
          _phoneE164Guess = _phoneCandidates[0] || null;
          _phoneNormalized = normalizeNumber(data.phoneNumber);
        }
      } catch (e) {
        console.warn('[contact:update] Falha na normalização de telefone:', e?.message || e);
      }

      const updated = await contactService.addOrUpdateUserContact(
        userId,
        workspaceId,
        {
          ...data,
          _phoneNormalized,
          _phoneCandidates,
          _phoneE164Guess
        }
      );
      emitToUser('contact:updated', updated);
    } catch (err) {
      console.error('🔥 [contact:update] Erro:', err);
      socket.emit('contact:error', { error: err.message });
    }
  });

  /**
   * Deletar contato
   * data esperado: { id }
   */
  socket.on('contact:delete', async (data) => {
    try {
      const { id } = data || {};
      if (!id) return socket.emit('contact:error', { error: 'ID do contato é obrigatório.' });

      await contactService.deleteUserContact(userId, workspaceId, id);
      emitToUser('contact:deleted', { id });
    } catch (err) {
      console.error('🔥 [contact:delete] Erro:', err);
      socket.emit('contact:error', { error: err.message });
    }
  });

  /**
   * Bloquear/desbloquear contato
   * data esperado: { id, blocked: true/false }
   */
  socket.on('contact:block', async (data) => {
    try {
      const { id, blocked } = data || {};
      if (!id || typeof blocked !== 'boolean') {
        return socket.emit('contact:error', { error: 'ID e status de bloqueio obrigatórios.' });
      }
      const result = await contactService.blockOrUnblockContact(userId, workspaceId, id, blocked);
      emitToUser('contact:blocked', result);
    } catch (err) {
      console.error('🔥 [contact:block] Erro:', err);
      socket.emit('contact:error', { error: err.message });
    }
  });

  // [Opcional] Evento para importação/exportação pode ser adicionado aqui.

  // Debug: confirma listeners ativos
  socket.emit('contact:ready', { message: "Contact socket listeners ativos." });
}
