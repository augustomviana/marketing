// backend/src/socketHandlers/groupHandlers.js

// -------------------------
// Handlers de Grupos (Socket.IO)
// -------------------------

export function registerGroupHandlers(io, socket, services) {
  const { groupService } = services;
  const userId = socket.user.id;

  console.log(`✅ [Socket] Registered GroupHandlers para userId=${userId}`);

  // Helper para broadcast apenas para o usuário dono
  const emitToUser = (event, payload) => io.to(userId).emit(event, payload);

  /**
   * Criação de grupo
   * data esperado: { name, ... }
   */
  socket.on('group:create', async (data) => {
    try {
      if (!data?.name) {
        return socket.emit('group:error', { error: 'Nome do grupo é obrigatório.' });
      }
      const sessionId = await groupService.getLatestSessionId(userId);
      if (!sessionId) {
        return socket.emit('group:error', { error: 'Usuário não possui sessão WhatsApp ativa.' });
      }
      const novoGrupo = await groupService.addOrUpdateUserGroup(userId, {
        ...data,
        sessionId
      });
      emitToUser('group:created', novoGrupo);
    } catch (err) {
      console.error('🔥 [group:create] Erro:', err);
      socket.emit('group:error', { error: err.message });
    }
  });

  /**
   * Listar grupos (pode aceitar filtros no data)
   */
  socket.on('group:list', async (data = {}) => {
    try {
      const result = await groupService.listUserGroups(userId, data);
      socket.emit('group:list', result);
    } catch (err) {
      console.error('🔥 [group:list] Erro:', err);
      socket.emit('group:error', { error: err.message });
    }
  });

  /**
   * Atualizar grupo
   * data esperado: { id, ...dados }
   */
  socket.on('group:update', async (data) => {
    try {
      if (!data?.id) {
        return socket.emit('group:error', { error: 'ID do grupo é obrigatório.' });
      }
      const updated = await groupService.addOrUpdateUserGroup(userId, data);
      emitToUser('group:updated', updated);
    } catch (err) {
      console.error('🔥 [group:update] Erro:', err);
      socket.emit('group:error', { error: err.message });
    }
  });

  /**
   * Deletar grupo
   * data esperado: { id }
   */
  socket.on('group:delete', async (data) => {
    try {
      const { id } = data;
      if (!id) return socket.emit('group:error', { error: 'ID do grupo é obrigatório.' });
      await groupService.deleteUserGroup(userId, id);
      emitToUser('group:deleted', { id });
    } catch (err) {
      console.error('🔥 [group:delete] Erro:', err);
      socket.emit('group:error', { error: err.message });
    }
  });

  // [Opcional] Evento para importação/exportação pode ser adicionado aqui.

  // Debug: confirma listeners ativos
  socket.emit('group:ready', { message: "Group socket listeners ativos." });
}
