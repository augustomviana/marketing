// backend/src/routes/ragKnowledgeRoutes.js

/**
 * =============================================================================
 * Rota de Gerenciamento de Conhecimento RAG
 * -----------------------------------------------------------------------------
 * OBJETIVO:
 * - Expor endpoints RESTful para upload, listagem e remoção de documentos
 *   da base de conhecimento RAG.
 * - Garantir segregação por tenant (via middleware de autenticação e tenantResolver).
 * - Servir como camada de roteamento, delegando lógica ao controller.
 *
 * DETALHES TÉCNICOS:
 * - Usa o middleware `multer` para lidar com uploads multipart/form-data.
 * - Agora utiliza `memoryStorage` para que os arquivos fiquem acessíveis em `file.buffer`
 *   diretamente na memória — essencial para extração de texto com `pdf-parse`, `mammoth` etc.
 *
 * USO:
 * - Deve ser montado no app.js ou server.js com:
 *     app.use('/api/rag/knowledge', authenticateJWT, tenantResolver, ragKnowledgeRoutes);
 * =============================================================================
 */

import express from 'express';
import multer from 'multer';
import {
  uploadKnowledge,
  listKnowledge,
  deleteKnowledge
} from '../controllers/ragKnowledgeController.js';
console.log("✅ ragKnowledgeRoutes carregado");

const router = express.Router();

router.use((req, res, next) => {
  console.log(`[RAG ROUTER] ${req.method} ${req.originalUrl} | path: ${req.path}`);
  next();
});

// ✅ Configura `multer` com armazenamento em memória para que o campo `file.buffer` esteja disponível
const upload = multer({ storage: multer.memoryStorage() });

// =============================================================
// ✅ ROTA DE TESTE DE ISOLAMENTO DO MULTER
// Adicione este bloco de código para o nosso teste final
// =============================================================
router.post('/test-upload', upload.array('files'), (req, res, next) => {
  console.log('--- ✅ ROTA DE TESTE /test-upload ALCANÇADA ---');
  console.log('Se você vê esta mensagem, o multer processou os arquivos sem travar.');
  console.log('Arquivos recebidos:', req.files);

  // Se chegamos aqui, o multer funcionou. Enviamos uma resposta simples.
  res.status(200).json({
    message: 'Teste do Multer bem-sucedido!',
    filesReceived: req.files.length
  });
});
// =============================================================


// ✅ POST /api/rag/knowledge/upload
// - Recebe múltiplos arquivos via campo `files` e encaminha para processamento no controller
// - Requer cabeçalho Authorization e multipart/form-data
router.post('/upload', upload.array('files'), uploadKnowledge);

// ✅ GET /api/rag/knowledge
// - Retorna todos os documentos indexados ou em processo para o tenant atual
router.get('/', listKnowledge);

// ✅ DELETE /api/rag/knowledge/:id
// - Remove um documento do RAG com base no ID e workspace do usuário autenticado
router.delete('/:id', deleteKnowledge);

export default router;
