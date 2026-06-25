/**
 * backend/src/routes/gmapExtractorRoutes.js
 * ----------------------------------------------------------------
 * Rotas REST para o módulo GMap Extractor.
 * - Protegido por middleware de autenticação JWT.
 * 
 * Endpoints:
 * - POST   /gmap-extractions                        → Submete nova extração
 * - GET    /gmap-extractions                        → Lista todas as extrações do usuário
 * - GET    /gmap-extractions/:id/leads              → Lista leads extraídos de uma extração
 * - POST   /gmap-extractions/:id/export             → Gera planilha Excel (.xlsx) para download
 * - GET    /gmap-extractions/:id/export/download    → Download autenticado do arquivo gerado
 * - POST   /gmap-extractions/:id/import-to-campaign → Importa leads para uma campanha WhatsApp
 * - GET    /gmap-extractions/:id/status             → Consulta status detalhado e logs
 * - POST   /gmap-extractions/:id/cancel             → Cancela uma extração em andamento
 * - DELETE /gmap-extractions/:id                    → Exclusão lógica da extração (soft delete)
 * - GET    /gmap-extractions/quota                  → Consulta quotas e limites de uso
 */

import express from 'express';
import path from 'path';
import fs from 'fs-extra';
import { 
  createGMapExtraction, 
  listGMapExtractions,
  listGMapExtractionLeads,
  exportGMapExtractionLeads,
  //downloadGMapExtractionExport,
  importGMapLeadsToCampaign,
  getGMapExtractionStatus,
  cancelGMapExtraction,
  deleteGMapExtraction, // ✅ CORRETO: import atualizado para soft delete
} from '../controllers/gmapExtractorController.js';
import { getGMapExtractionQuota } from '../controllers/gmapQuotaController.js'; // Nova rota quotas
import { authenticate } from '../middlewares/authMiddleware.js'; // middleware de autenticação JWT

const router = express.Router();

//router.get('gmap-extractions/:id/export/download',downloadGMapExtractionExport);


// ✅ Aplica autenticação a todas as rotas deste router
router.use(authenticate);

// Rota para consulta das quotas e limites de uso do módulo GMap Extractor
router.get('/gmap-extractions/quota', getGMapExtractionQuota);


// Submissão de nova extração
router.post('/gmap-extractions', createGMapExtraction);

// Listagem das extrações do usuário (apenas as NÃO excluídas)
router.get('/gmap-extractions', listGMapExtractions);

// Listagem dos leads de uma extração específica
router.get('/gmap-extractions/:id/leads', listGMapExtractionLeads);

// Exportação dos leads para Excel (.xlsx)
router.post('/gmap-extractions/:id/export', exportGMapExtractionLeads);

// ✅ Exclusão lógica (soft delete) de uma extração
router.delete('/gmap-extractions/:id', deleteGMapExtraction);

/* Download autenticado do arquivo Excel gerado
router.get('/gmap-extractions/:id/export/download', async (req, res) => {
  try {
    const { id } = req.params;
    const { file } = req.query;
    if (!file) return res.status(400).json({ error: 'Arquivo não informado.' });

    // Em ES Modules, __dirname não existe, usa import.meta.url + path.dirname
    const __dirname = path.dirname(new URL(import.meta.url).pathname);
    const exportDir = path.join(__dirname, '../../tmp/gmap-exports');
    const filePath = path.join(exportDir, file);

    if (!await fs.pathExists(filePath)) {
      return res.status(404).json({ error: 'Arquivo não encontrado.' });
    }
    res.download(filePath, file);
  } catch (error) {
    console.error('Erro no download do arquivo Excel:', error);
    res.status(500).json({ error: 'Erro interno ao baixar arquivo.' });
  }
});*/

// Importar leads da extração para campanha WhatsApp
router.post('/gmap-extractions/:id/import-to-campaign', importGMapLeadsToCampaign);

// Consulta status detalhado, progresso e logs da extração
router.get('/gmap-extractions/:id/status', getGMapExtractionStatus);

// Cancelamento de uma extração em andamento
router.post('/gmap-extractions/:id/cancel', cancelGMapExtraction);



export default router;
