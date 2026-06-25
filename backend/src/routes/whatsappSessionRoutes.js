// backend/src/routes/whatsappSessionRoutes.js
import express from 'express';
console.log('--- Tentando importar checkSessionOwnership ---'); // Adicione esta linha
// Importamos o controller E o middleware checkSessionOwnership dele
import {
    createSession,
    endSession,
    listSessions,
    getStatus,
    getQrCode,
    resetSession,
    checkSessionOwnership // Importar o middleware
} from '../controllers/whatsappSessionController.js';
console.log('--- Importação de checkSessionOwnership concluída ---'); // Adicione esta linha
const router = express.Router();

// ✅ Todas as rotas aqui assumem que o user já foi autenticado por authMiddleware na app.use!
// O middleware checkSessionOwnership adiciona validação de propriedade PARA SESSÕES ESPECÍFICAS.


/**
 * Inicia uma sessão WhatsApp (REST)
 * POST /api/sessions/start
 * Body: { sessionId }
 * - Não requer checkSessionOwnership, pois a sessão pode estar sendo criada.
 * - userId virá do middleware de autenticação (req.user).
 */
router.post('/start', createSession); // Chama diretamente o handler do controller


/**
 * Encerra uma sessão WhatsApp específica.
 * POST /api/sessions/end
 * Body: { sessionId }
 * - Requer checkSessionOwnership para garantir que o usuário autenticado é o proprietário da sessão.
 */
router.post('/end', checkSessionOwnership, endSession); // Aplica o middleware antes do handler


/**
 * Lista todas as sessões do usuário autenticado.
 * GET /api/sessions/
 * - Não requer checkSessionOwnership por sessionId (lista TODAS do user logado).
 * - userId virá do middleware de autenticação (req.user).
 */
router.get('/', listSessions); // Chama diretamente o handler do controller


/**
 * Consulta o status de uma sessão específica.
 * GET /api/sessions/:sessionId/status
 * - Requer checkSessionOwnership para garantir que o usuário autenticado é o proprietário da sessão.
 * - sessionId virá dos parâmetros da rota.
 */
router.get('/:sessionId/status', checkSessionOwnership, getStatus); // Aplica o middleware antes do handler


/**
 * Retorna o QR code armazenado para uma sessão específica.
 * GET /api/sessions/:sessionId/qr
 * - Requer checkSessionOwnership para garantir que o usuário autenticado é o proprietário da sessão.
 * - sessionId virá dos parâmetros da rota.
 */
router.get('/:sessionId/qr', checkSessionOwnership, getQrCode); // Aplica o middleware antes do handler


/**
 * Reseta completamente uma sessão WhatsApp específica.
 * POST /api/sessions/reset
 * Body: { sessionId }
 * - Requer checkSessionOwnership para garantir que o usuário autenticado é o proprietário da sessão.
 */
router.post('/reset', checkSessionOwnership, resetSession); // Aplica o middleware antes do handler

export default router;
