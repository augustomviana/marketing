//backend/src/routes/leadRoutes.js

// ============================================================================
// ✅ Rota: POST /api/leads/import-csv
// ----------------------------------------------------------------------------
// Objetivo:
// - Permitir upload de um arquivo CSV contendo múltiplos leads.
// - Usar multer para receber o arquivo (campo: 'file').
// - Encaminhar para o controller importLeadsCsv.
// ============================================================================

import express from 'express';
import multer from 'multer';
import { importLeadsCsv } from '../controllers/leadController.js';
import { authenticate } from '../middlewares/authMiddleware.js'; // ajuste conforme sua estrutura

const router = express.Router();

// ✅ Configuração do multer para salvar o arquivo temporariamente
const upload = multer({ dest: 'uploads/' }); // pasta temporária para CSV

// ✅ Rota protegida (ajuste conforme seu middleware real)
router.post(
  '/import-csv',
  authenticate,           // Protege a rota (JWT, sessão, etc)
  upload.single('file'),  // Espera um campo multipart chamado 'file'
  importLeadsCsv          // Controller que processa e insere os dados
);

export default router;
