// -------------------------
// Socket Handlers de Kanban
// -------------------------
export function registerKanbanHandlers(io, socket, services) {
  console.log('✅ KanbanHandlers registrados para userId=' + socket.user.id);

  // Criar Board
  socket.on('kanban:createBoard', async (data) => {
    try {
      if (!data?.userId || !data?.title) throw new Error('Missing userId or title');
      const board = await services.kanbanService.createBoard(data);
      socket.emit('kanban:boardCreated', board);
      console.log('✅ [kanban:createBoard]', board);
    } catch (err) {
      console.error('❌ [kanban:createBoard]', err);
      socket.emit('kanban:error', { error: err.message });
    }
  });

  // Listar Boards
  socket.on('kanban:listBoards', async ({ userId }) => {
    try {
      if (!userId) throw new Error('Missing userId');
      const boards = await services.kanbanService.listBoardsByUser(userId);
      socket.emit('kanban:boardsList', boards);
      console.log('✅ [kanban:listBoards]', boards.length, 'itens');
    } catch (err) {
      console.error('❌ [kanban:listBoards]', err);
      socket.emit('kanban:error', { error: err.message });
    }
  });

  // Atualizar Board
  socket.on('kanban:updateBoard', async ({ id, data }) => {
    try {
      if (!id) throw new Error('Missing board id');
      const updated = await services.kanbanService.updateBoard(id, data);
      socket.emit('kanban:boardUpdated', updated);
      console.log('✅ [kanban:updateBoard]', updated);
    } catch (err) {
      console.error('❌ [kanban:updateBoard]', err);
      socket.emit('kanban:error', { error: err.message });
    }
  });

  // Deletar Board
  socket.on('kanban:deleteBoard', async ({ id }) => {
    try {
      if (!id) throw new Error('Missing board id');
      await services.kanbanService.deleteBoard(id);
      socket.emit('kanban:boardDeleted', { id });
      console.log('✅ [kanban:deleteBoard]', id);
    } catch (err) {
      console.error('❌ [kanban:deleteBoard]', err);
      socket.emit('kanban:error', { error: err.message });
    }
  });
}
