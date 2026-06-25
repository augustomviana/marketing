// backend/src/services/broadcastService.js

/*Objetivo: Emite um evento imediato via Socket.IO para todos os clientes conectados (real-time).
Uso: Qualquer alteração em leads/campanhas (ex: novo lead, status mudou) pode chamar emitLeadUpdate(...) para atualizar o frontend em tempo real.
Execução: Sincrona ou "fire-and-forget" (mas não é fila de processamento em background).*/


import { getIO } from '../socket.js'; // Assuma que existe um helper para acessar o io global

export function emitLeadUpdate({ type, campaignId, lead, status, userId }) {
  const io = getIO();
  io.emit('leads-update', {
    type,
    campaignId,
    lead,
    status,
    userId,
    timestamp: new Date()
  });
}
