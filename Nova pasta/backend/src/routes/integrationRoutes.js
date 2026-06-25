/**
 * ====================================================================
 * ✅ backend/src/routes/integrationRoutes.js
 * --------------------------------------------------------------------
 * Rotas REST para o modelo Integration.
 *
 * Endpoints:
 * - GET /api/integrations         - Lista todas as integrações.
 * - GET /api/integrations/:id     - Detalha integração por ID.
 * - POST /api/integrations        - Cria nova integração.
 * - PUT /api/integrations/:id     - Atualiza integração existente.
 * - DELETE /api/integrations/:id  - Remove integração.
 *
 * Proteção:
 * - Middleware de autenticação JWT
 * - Middleware de role ADMIN
 * ====================================================================
 */

import express from 'express';
import * as integrationController from '../controllers/integrationController.js';
import { authenticate } from '../middlewares/authMiddleware.js';
import roleMiddleware from '../middlewares/roleMiddleware.js';

const router = express.Router();

// Middleware global: exige autenticação
router.use(authenticate);

// Middleware adicional: exige role ADMIN para todas as rotas Integration
router.use(roleMiddleware(['ADMIN']));

// Rotas REST
router.get('/', integrationController.listIntegrations);
router.get('/:id', integrationController.getIntegration);
router.post('/', integrationController.createIntegration);
router.put('/:id', integrationController.updateIntegration);
router.delete('/:id', integrationController.deleteIntegration);

export default router;
