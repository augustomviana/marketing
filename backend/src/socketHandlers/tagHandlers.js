// -------------------------
// Socket Handlers de Tags
// -------------------------
export function registerTagHandlers(io, socket, services) {
  console.log('✅ TagHandlers registrados para userId=' + socket.user.id);

  // Criar nova Tag
  socket.on('tag:create', async (data) => {
    try {
      if (!data?.label) throw new Error('Missing tag label');
      const result = await services.tagService.createTag(data);
      socket.emit('tag:created', result);
      console.log('✅ [tag:create]', result);
    } catch (err) {
      console.error('❌ [tag:create]', err);
      socket.emit('tag:error', { error: err.message });
    }
  });

  // Listar todas as Tags
  socket.on('tag:list', async () => {
    try {
      const tags = await services.tagService.listTags();
      socket.emit('tag:list', tags);
      console.log('✅ [tag:list]', tags.length, 'itens');
    } catch (err) {
      console.error('❌ [tag:list]', err);
      socket.emit('tag:error', { error: err.message });
    }
  });

  // Atualizar Tag
  socket.on('tag:update', async ({ id, data }) => {
    try {
      if (!id) throw new Error('Missing tag id');
      const updated = await services.tagService.updateTag(id, data);
      socket.emit('tag:updated', updated);
      console.log('✅ [tag:update]', updated);
    } catch (err) {
      console.error('❌ [tag:update]', err);
      socket.emit('tag:error', { error: err.message });
    }
  });

  // Deletar Tag
  socket.on('tag:delete', async ({ id }) => {
    try {
      if (!id) throw new Error('Missing tag id');
      await services.tagService.deleteTag(id);
      socket.emit('tag:deleted', { id });
      console.log('✅ [tag:delete]', id);
    } catch (err) {
      console.error('❌ [tag:delete]', err);
      socket.emit('tag:error', { error: err.message });
    }
  });
}
