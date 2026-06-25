/**
 * =============================================================================
 * backend/src/utils/textExtractor.js
 * =============================================================================
 * Serviço utilitário para extração de texto de arquivos binários.
 *
 * OBJETIVO:
 * - Extrair texto bruto (rawText) de arquivos enviados para a base RAG.
 * - Suporta PDF, DOCX, TXT, e fallback genérico.
 * - Arquitetado para futura expansão (OCR, HTML, EPUB, etc).
 *
 * DEPENDÊNCIAS:
 * - pdf-parse: leitura de PDFs
 * - mammoth: leitura de DOCX
 *
 * =============================================================================
 */

import pdf from 'pdf-parse';
import mammoth from 'mammoth';

// Mapas de tipos MIME para funções de extração
const extractors = {
  'application/pdf': extractFromPDF,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': extractFromDocx,
  'application/msword': extractFromLegacyDoc, // DOC antigo (não suportado no momento)
  'text/plain': extractFromTxt
};

/**
 * Função principal de extração.
 * Identifica o tipo MIME e delega para o extrator adequado.
 * Retorna texto limpo e padronizado.
 *
 * @param {Buffer} buffer - Conteúdo do arquivo
 * @param {string} mimetype - Tipo MIME (ex: application/pdf)
 * @returns {Promise<string>} - Texto extraído
 */
export async function extractTextFromBuffer(buffer, mimetype) {
  try {
    // 🔍 Valida se o buffer existe e é minimamente legível
    if (!buffer || buffer.length < 20) {
      console.warn('[Extractor] Buffer vazio ou inválido para extração.');
      return '';
    }

    const extractor = extractors[mimetype];

    if (extractor) {
      const text = await extractor(buffer);
      return sanitizeText(text);
    }

    console.warn(`[Extractor] Tipo MIME não suportado diretamente: ${mimetype}. Usando fallback genérico.`);
    return sanitizeText(buffer.toString('utf8')); // Fallback para texto puro

  } catch (err) {
    console.error(`[Extractor] Erro ao extrair texto (${mimetype}):`, err);
    return ''; // Fallback seguro em caso de falha
  }
}

/**
 * Extração de texto a partir de PDF (pdf-parse)
 * @param {Buffer} buffer
 * @returns {Promise<string>}
 */
async function extractFromPDF(buffer) {
  try {
    // 🛡️ Garante que seja um tipo compatível com pdf-parse
    const typedBuffer = buffer instanceof Uint8Array ? buffer : Buffer.from(buffer);
    const data = await pdf(typedBuffer);
    return data.text || '';
  } catch (err) {
    console.error('[PDF Extractor] Falha ao extrair texto do PDF:', err.message);
    return '';
  }
}

/**
 * Extração de texto a partir de DOCX (mammoth)
 * @param {Buffer} buffer
 * @returns {Promise<string>}
 */
async function extractFromDocx(buffer) {
  try {
    const result = await mammoth.extractRawText({ buffer });
    return result.value || '';
  } catch (err) {
    console.error('[DOCX Extractor] Erro ao extrair texto do DOCX:', err.message);
    return '';
  }
}

/**
 * Extração de texto a partir de arquivos TXT
 * @param {Buffer} buffer
 * @returns {string}
 */
function extractFromTxt(buffer) {
  return buffer.toString('utf8');
}

/**
 * Placeholder para .doc (binário antigo) — ainda não suportado
 * @returns {string}
 */
function extractFromLegacyDoc() {
  console.warn('[Extractor] Formato .doc (MS Word antigo) não suportado no momento.');
  return '';
}

/**
 * Limpa e sanitiza o texto extraído
 * - Remove caracteres nulos (\u0000)
 * - Normaliza espaços e quebras de linha
 * @param {string} text
 * @returns {string}
 */
function sanitizeText(text = '') {
  return text
    .replace(/\u0000/g, '') // remove byte 0x00 (caractere nulo)
    .replace(/\r\n/g, '\n') // padroniza quebras de linha
    .replace(/\n{2,}/g, '\n\n') // evita quebras múltiplas
    .replace(/[ \t]{2,}/g, ' ') // remove excesso de espaço/tabs
    .trim();
}