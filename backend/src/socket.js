// backend/src/socket.js

/**
 * Módulo utilitário para acesso global à instância do Socket.IO.
 * 
 * Permite setar e recuperar a instância io de forma segura e isolada.
 * Usado em controllers/services que precisam emitir eventos real-time.
 * 
 * Observação: NÃO cria uma nova instância! Apenas expõe a já criada no server.js
 * 
 * Compatível com módulos legados (mantém assinatura dos métodos existentes).
 * Adiciona método emitToUser para emissão segura de eventos exclusivos por usuário (room user:{userId}).
 */
console.log('src/socket.js carregado!');
let ioInstance = null;

/**
 * Seta a instância do Socket.IO globalmente (chame no server.js assim que instanciar o io)
 * @param {Server} io 
 */
export function setIO(io) {
  ioInstance = io;
}



/**
 * Retorna a instância global do Socket.IO (para emitir eventos real-time)
 * @returns {Server}
 */
export function getIO() {
  if (!ioInstance) {
      console.log('[SOCKET] Tentativa de uso sem inicializar: getIO()');
    throw new Error('Socket.IO não inicializado! Chame setIO(io) no server.js.');
  }
  return ioInstance;
}

/**
 * Emite evento somente para o usuário autenticado, usando uma room exclusiva (user:{userId}).
 * Não interfere em módulos legados; é apenas uma utilidade extra para emissão granular.
 * @param {string} userId 
 * @param {string} event 
 * @param {any} payload 
 */
export function emitToUser(userId, event, payload) {
  if (!ioInstance) {
    console.log(`[SOCKET] Tentativa de uso sem inicializar: emitToUser(${userId}, ${event})`);
    throw new Error('Socket.IO não inicializado! Chame setIO(io) no server.js.');
  }
  ioInstance.to(`user:${userId}`).emit(event, payload);
}
