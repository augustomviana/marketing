// backend/src/routes/whatsappSessionsListRoutes.js
/**
 * ----------------------------------------------------------------------------
 * Rotas REST para expor a lista resumida de sessões WhatsApp do usuário.
 * ----------------------------------------------------------------------------
 * - GET /api/whatsapp-sessions (autenticado)
 * ----------------------------------------------------------------------------
 */

import express from 'express';
import { authenticate } from "../middlewares/authMiddleware.js"; // CORRETO!
import { getWhatsappSessions } from "../controllers/whatsappSessionController.js";
const router = express.Router();

router.get('/', authenticate, getWhatsappSessions); // Usa authenticate, não authMiddleware

export default router;
