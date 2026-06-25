// backend/src/routes/campaignFilesRoutes.js
/**
 * Alias REST para RAG por campanha.
 * Mantém a lógica existente (ragKnowledgeController) e apenas injeta o campaignId da URL.
 * Endpoints:
 *  - POST   /api/campaigns/:id/files
 *  - GET    /api/campaigns/:id/files
 *  - DELETE /api/campaigns/:id/files/:fileId
 */

import express from 'express';
import multer from 'multer';
import {
  uploadKnowledge,
  listKnowledge,
  deleteKnowledge,
} from '../controllers/ragKnowledgeController.js';

const router = express.Router({ mergeParams: true });

// Mesmo padrão do módulo RAG atual (memória, limites defensivos)
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024, files: 10 }, // 25MB x 10
});

// Upload de arquivos para a campanha
router.post('/', upload.array('files', 10), (req, res, next) => {
  req.query.campaignId = req.params.id; // injeta contexto
  return uploadKnowledge(req, res, next);
});

// Listar arquivos da campanha
router.get('/', (req, res, next) => {
  req.query.campaignId = req.params.id;
  return listKnowledge(req, res, next);
});

// Remover arquivo da campanha
router.delete('/:fileId', (req, res, next) => {
  req.query.campaignId = req.params.id;
  // o controller deleteKnowledge espera :id
  req.params.id = req.params.fileId;
  return deleteKnowledge(req, res, next);
});

export default router;
