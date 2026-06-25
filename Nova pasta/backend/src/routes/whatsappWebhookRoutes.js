/**
 * backend/src/routes/whatsappWebhookRoutes.js
 * ----------------------------------------------------------------
 * Rotas para recebimento de mensagens do WhatsApp (Webhook ou Proxy)
 * Dispara pipeline de IA (processamento automático) em cada POST.
 * ----------------------------------------------------------------
 */

import express from 'express';
import { processIncomingMessagePipeline } from '../middlewares/iaMessagePipelineMiddleware.js';

const router = express.Router();

/**
 * POST /api/whatsapp/incoming
 * --------------------------------------------------------------
 * Endpoint para recebimento de mensagens do WhatsApp.
 * - Recebe payload JSON (body, from, to, etc)
 * - Chama pipeline IA para salvar e enfileirar para processamento.
 * - Responde imediatamente (pipeline assíncrono).
 * --------------------------------------------------------------
 * Exemplo de uso (Webhook/Puppeteer/Proxy):
 * POST http://localhost:3333/api/whatsapp/incoming
 * {
 *   "workspaceId": "default",
 *   "sessionId": "uuid-da-sessao",
 *   "from": "5511999999999@c.us",
 *   "to": "5511888888888@c.us",
 *   "body": "Sua mensagem recebida",
 *   "isFromMe": false
 * }
 */
router.post('/incoming', processIncomingMessagePipeline);

export default router;
