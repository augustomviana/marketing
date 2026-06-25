// -------------------------
// Socket Handlers de Campanhas
// -------------------------
export function registerCampaignHandlers(io, socket, services) {
  console.log('✅ CampaignHandlers registrados para userId=' + socket.user.id);

  // Criar nova campanha
  socket.on('campaign:create', async (data) => {
    try {
      const userId = socket.user.id;
      const result = await services.campaignService.createCampaign({
        ...data,
        userId
      });
      socket.emit('campaign:created', result);
      console.log('✅ [campaign:create]', result);
    } catch (err) {
      console.error('❌ [campaign:create]', err);
      socket.emit('campaign:error', { error: err.message });
    }
  });

  // Listar campanhas do usuário
  socket.on('campaign:list', async () => {
    try {
      const userId = socket.user.id;
      const campaigns = await services.campaignService.listCampaignsByUser(userId);
      socket.emit('campaign:list', campaigns);
      console.log('✅ [campaign:list]', campaigns.length, 'itens');
    } catch (err) {
      console.error('❌ [campaign:list]', err);
      socket.emit('campaign:error', { error: err.message });
    }
  });

  // Atualizar campanha
  socket.on('campaign:update', async ({ id, data }) => {
    try {
      if (!id) throw new Error('Missing campaign id');
      const updated = await services.campaignService.updateCampaign(id, data);
      socket.emit('campaign:updated', updated);
      console.log('✅ [campaign:update]', updated);
    } catch (err) {
      console.error('❌ [campaign:update]', err);
      socket.emit('campaign:error', { error: err.message });
    }
  });

  // Deletar campanha
  socket.on('campaign:delete', async ({ id }) => {
    try {
      if (!id) throw new Error('Missing campaign id');
      await services.campaignService.deleteCampaign(id);
      socket.emit('campaign:deleted', { id });
      console.log('✅ [campaign:delete]', id);
    } catch (err) {
      console.error('❌ [campaign:delete]', err);
      socket.emit('campaign:error', { error: err.message });
    }
  });
}
