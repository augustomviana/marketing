/**
 * Dashboard Routes
 * ----------------------------------------------------------------------------
 * Define as rotas relacionadas ao dashboard.
 *
 * Inclui:
 * - GET /api/dashboard
 *
 * Obs:
 * - Usa controller para retornar dados agregados de forma centralizada
 *   para o frontend.
 */

import express from 'express';
import { getDashboardStats } from '../controllers/dashboardController.js';

const router = express.Router();

/**
 * @route   GET /api/dashboard
 * @desc    Retorna estatísticas agregadas para o Dashboard
 * @access  Autenticado (middleware pode ser adicionado se necessário)
 */
router.get('/', getDashboardStats);

export default router;
