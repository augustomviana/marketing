/**
 * =============================================================================
 * backend/src/routes/auditLogRoutes.js
 * -----------------------------------------------------------------------------
 * Rotas para consulta de logs de auditoria de IA/automação.
 * =============================================================================
 */

import express from 'express';
import { authenticate } from '../middlewares/authMiddleware.js';
import { tenantResolver } from '../middlewares/tenantResolver.js';
import { getAuditLogs, patchAuditLogFeedback } from '../controllers/auditLogController.js';


const router = express.Router();

/**
 * GET /api/audit-log
 * -----------------------------------------------------------------------------
 * Lista logs de auditoria, seguro para multi-tenant, suporta paginação.
 */
router.get(
  '/',
  authenticate,
  tenantResolver,
  getAuditLogs
);

/**
 * PATCH /api/audit-log/:id/feedback
 * -----------------------------------------------------------------
 * Registra feedback de operador sobre decisão IA (ACEITO/RECUSADO).
 */
router.patch(
  '/:id/feedback',
  authenticate,
  tenantResolver, // Mantém segregação multi-tenant
  patchAuditLogFeedback
);

export default router;