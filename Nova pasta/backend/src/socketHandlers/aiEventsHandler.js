/**
 * =============================================================================
 * backend/src/socketHhandlers/aiEventsHandler.js
 * -----------------------------------------------------------------------------
 * Handlers para eventos IA em tempo real via Socket.IO
 * Objetivo:
 * - Emitir eventos preditivos e sugestões IA para frontend.
 * - Garantir multi-tenant (incluindo workspaceId nos eventos).
 * - Plugável e não intrusivo para módulos legados.
 * =============================================================================
 */

/**
 * Inicializa handlers IA nos sockets ativos.
 * Chamada no setup do servidor Socket.IO.
 * @param {SocketIO.Server} io - Instância global do Socket.IO
 */
export function registerAIEvents(io) {
  // 🔹 Listener: apenas para exemplo, se precisar receber algo do frontend
  io.on('connection', (socket) => {
    // Recebe contexto do usuário e workspace, se necessário
    const { workspaceId, userId } = socket.handshake.query;

    // --- Exemplo: pode autenticar ou logar conexões
    console.log(`[AIEvents] Socket conectado - User: ${userId} | Workspace: ${workspaceId}`);

    // 1️⃣ – Emite intenção classificada para o frontend em tempo real
    socket.on('server:receive-intent', (payload) => {
      // payload = { conversationId, messageId, intent, timestamp, workspaceId }
      socket.emit('receive-intent', payload);
    });

    // 2️⃣ – Emite sentimento analisado em tempo real
    socket.on('server:receive-sentiment', (payload) => {
      // payload = { conversationId, messageId, sentiment, score, timestamp, workspaceId }
      socket.emit('receive-sentiment', payload);
    });

    // 3️⃣ – Sugestão automática de resposta (LLM)
    socket.on('server:ai-suggest-response', (payload) => {
      // payload = { conversationId, messageId, aiResponse, provider, model, workspaceId }
      socket.emit('ai-suggest-response', payload);
    });

    // 4️⃣ – Trigger de workflow/automação IA
    socket.on('server:workflow-trigger', (payload) => {
      // payload = { eventType, data, workspaceId }
      socket.emit('workflow-trigger', payload);
    });

    // 5️⃣ – Log/Audit trail IA em tempo real
    socket.on('server:ai-audit-log', (payload) => {
      // payload = { action, entity, entityId, userId, aiVersion, result, workspaceId, timestamp }
      socket.emit('ai-audit-log', payload);
    });

    // (Opcional) Desconexão
    socket.on('disconnect', () => {
      console.log(`[AIEvents] Socket desconectado - User: ${userId} | Workspace: ${workspaceId}`);
    });
  });
}
