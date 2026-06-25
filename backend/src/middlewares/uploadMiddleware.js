// backend/src/middlewares/uploadMiddleware.js

/**
 * =============================================================================
 * Middleware de Upload com Multer
 * -----------------------------------------------------------------------------
 * OBJETIVO:
 * - Validar e aceitar arquivos permitidos para indexação RAG, campanhas, etc.
 * - Restringe tipo e tamanho.
 * - Armazena arquivos em memória (pode ser alterado para disco, se necessário).
 * =============================================================================
 */

import multer from 'multer';

// Tipos MIME aceitos
const allowedMimeTypes = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

// Tamanho máximo por arquivo: 10 MB
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

// Armazenamento em memória (pode ser alterado para diskStorage)
const storage = multer.memoryStorage();

// Filtro de tipo de arquivo
function fileFilter(req, file, cb) {
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new multer.MulterError(
        'LIMIT_UNEXPECTED_FILE',
        'Tipo de arquivo não suportado. Use PDF, DOC, DOCX ou TXT.'
      )
    );
  }
}

// Instância base configurável
export const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter,
});

// Exporta para uso como upload.array('files') ou .single(...) em cada rota
