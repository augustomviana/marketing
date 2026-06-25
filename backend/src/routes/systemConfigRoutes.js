/**
 * systemConfigRoutes.js
 * ----------------------------------------------------------------
 * Rotas REST para Configurações do Sistema (SystemConfig).
 * 
 * Endpoints:
 * - GET /api/system-config     -> Lista todas as configurações
 * - PUT /api/system-config/:key -> Atualiza valor de configuração
 * 
 * Proteção:
 * - Middleware de autenticação JWT
 * - Verificação de role ADMIN
 * 
 * Observação:
 * - Não interfere em módulos legados.
 */

import express from 'express';
import { listSystemConfigs, setSystemConfig } from '../controllers/systemConfigController.js';
import { authenticate } from '../middlewares/authMiddleware.js';
import roleMiddleware from '../middlewares/roleMiddleware.js';

const router = express.Router();

// Middleware global: exige usuário autenticado
router.use(authenticate);

// Middleware adicional: exige role ADMIN
router.use(roleMiddleware(['admin']));

// GET /api/system-config
router.get('/', listSystemConfigs);

// PUT /api/system-config/:key
router.put('/:key', setSystemConfig);

export default router;
