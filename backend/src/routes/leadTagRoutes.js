/**
 * =============================================================================
 * backend/src/routes/leadTagRoutes.js
 * -----------------------------------------------------------------------------
 * Rotas REST para gerenciamento de TAGs de LEAD.
 *
 * MONTAGEM:
 * - Este router deve ser acoplado em `server.js` ou `app.js` como:
 *     import leadTagRoutes from './routes/leadTagRoutes.js';
 *     app.use('/api/leads', authMiddleware, leadTagRoutes);
 *
 * OBS:
 * - Assume que middlewares de autenticação/autorização (ex.: JWT) já estão
 *   aplicados no nível superior (`/api/leads`).
 * - Não quebra módulos legados, adiciona apenas endpoints de tags.
 * =============================================================================
 */

import { Router } from 'express';
import {
  listLeadTags,
  addTagToLead,
  removeLeadTag,
} from '../controllers/leadTagController.js';

const router = Router();

// GET /api/leads/:id/tags
router.get('/:id/tags', listLeadTags);

// POST /api/leads/:id/tags
router.post('/:id/tags', addTagToLead);

// DELETE /api/leads/:id/tags/:tagId
router.delete('/:id/tags/:tagId', removeLeadTag);

export default router;
