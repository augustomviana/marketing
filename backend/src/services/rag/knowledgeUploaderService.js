// backend/src/services/rag/knowledgeUploaderService.js

/**
 * =============================================================================
 * Serviço unificado de Ingestão e Gerenciamento de Conhecimento RAG
 * -----------------------------------------------------------------------------
 * - Compatível com a base atual e **multi-tenant**.
 * - Suporte **opcional** a `campaignId` (RAG contextual por campanha).
 * - **Regra de tipos (alinhada ao Prisma atual):**
 * • workspaceId  => STRING (sempre)
 * • campaignId   => INT (opcional; pode ser null/undefined)
 * - Responsável APENAS pela persistência dos documentos no banco de dados.
 * - Comentários detalhados e logs de depuração.
 * =============================================================================
 */

import { prisma } from '../../prisma.js';
import { extractTextFromBuffer } from '../../utils/textExtractor.js';

/* ============================================================================
 * Helpers de normalização de IDs
 * ==========================================================================*/

/**
 * Converte possíveis valores para inteiro (ou undefined se vazio/ inválido).
 * Útil para `campaignId` que pode não existir.
 */
function toIntOrUndef(v) {
  if (v === null || v === undefined || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Garante string não vazia; lança erro se inválida.
 * Útil para `workspaceId` que é obrigatório e string no schema.
 */
function toStrOrThrow(v, field) {
  const s = v != null ? String(v) : '';
  if (!s) throw new Error(`${field} inválido ou ausente (esperado string).`);
  return s;
}

/**
 * Normaliza `workspaceId` (string obrigatória) e `campaignId` (int opcional).
 */
function normalizeIds({ workspaceId, campaignId = null }) {
  const wsStr = toStrOrThrow(workspaceId, 'workspaceId'); // STRING (Prisma)
  const campInt = toIntOrUndef(campaignId);                // INT|undefined
  return { workspaceId: wsStr, campaignId: campInt };
}

/* ============================================================================
 * uploadFilesKnowledge
 * ----------------------------------------------------------------------------
 * - Ingestão de múltiplos arquivos (buffer em memória).
 * - Extrai `rawText` via `extractTextFromBuffer`.
 * - Persiste em `ragKnowledge` com `workspaceId` (string) e `campaignId` (int|null).
 * - RETORNA os registros criados para o controller enfileirar.
 * ==========================================================================*/
export async function uploadFilesKnowledge(files, workspaceId, campaignId = null) {
  const { workspaceId: wsStr, campaignId: campInt } = normalizeIds({ workspaceId, campaignId });

  if (!Array.isArray(files) || files.length === 0) {
    throw new Error('Nenhum arquivo para processar.');
  }

  const createdRecords = [];

  for (const file of files) {
    try {
      console.log('[RAG][uploadFilesKnowledge] Recebido arquivo:', {
        originalname: file?.originalname,
        mimetype: file?.mimetype,
        size: file?.size,
        hasBuffer: !!file?.buffer,
        campaignId: campInt ?? null,
        workspaceId: wsStr,
      });

      if (!file?.buffer || !file?.mimetype) {
        console.warn(`[RAG] Arquivo inválido/sem buffer ou mimetype: ${file?.originalname || '(sem nome)'}`);
        continue; // ignora este item e segue o loop
      }

      // Extração de texto bruto conforme tipo
      const rawText = await extractTextFromBuffer(file.buffer, file.mimetype);

      // Cria registro no banco, vinculando opcionalmente à campanha
      const record = await prisma.ragKnowledge.create({
        data: {
          workspaceId: wsStr,              // STRING
          campaignId: campInt ?? null,     // INT|null
          sourceType: file.mimetype,
          sourceName: file.originalname || 'arquivo-sem-nome',
          rawText: rawText ?? '',
          status: 'PENDING',
          metadata: { size: file.size ?? 0 },
        },
      });

      createdRecords.push(record);

    } catch (err) {
      // Mantém fluxo resiliente: loga e prossegue com os demais
      console.error(`❌ [RAG] Falha ao processar "${file?.originalname || '(sem nome)'}":`, err?.message || err);
      // Opcional: criar registro com status "ERROR"
    }
  }

  return createdRecords;
}

/* ============================================================================
 * uploadRawKnowledge
 * ----------------------------------------------------------------------------
 * - Ingestão direta de texto (sem arquivo).
 * - Persiste com `workspaceId` string e `campaignId` int|null.
 * - RETORNA o registro criado para o controller enfileirar.
 * ==========================================================================*/
export async function uploadRawKnowledge({
  workspaceId,
  campaignId = null,
  sourceType,
  sourceName,
  rawText,
  metadata = {},
}) {
  const { workspaceId: wsStr, campaignId: campInt } = normalizeIds({ workspaceId, campaignId });

  if (!sourceType || !rawText) {
    return { success: false, reason: 'MISSING_REQUIRED_FIELDS' };
  }

  try {
    const record = await prisma.ragKnowledge.create({
      data: {
        workspaceId: wsStr,              // STRING
        campaignId: campInt ?? null,     // INT|null
        sourceType,
        sourceName: sourceName || 'raw-text',
        rawText,
        status: 'PENDING',
        metadata,
      },
    });

    return { success: true, record };
  } catch (err) {
    console.error('❌ [uploadRawKnowledge] Falha ao registrar conhecimento:', err?.message || err);
    return { success: false, reason: 'DB_ERROR' };
  }
}

/* ============================================================================
 * fetchAllKnowledge
 * ----------------------------------------------------------------------------
 * - Lista documentos por `workspaceId` (string) e, opcionalmente, `campaignId`.
 * - `campaignId` é incluído no filtro apenas se definido (INT).
 * ==========================================================================*/
export async function fetchAllKnowledge(workspaceId, campaignId = null) {
  const { workspaceId: wsStr, campaignId: campInt } = normalizeIds({ workspaceId, campaignId });

  const where = {
    workspaceId: wsStr,                                     // STRING
    ...(campInt !== undefined ? { campaignId: campInt } : {}), // INT quando presente
  };

  return prisma.ragKnowledge.findMany({
    where,
    orderBy: { createdAt: 'desc' },
  });
}

/* ============================================================================
 * removeKnowledge
 * ----------------------------------------------------------------------------
 * - Remove documento por `id` (INT) restrito ao `workspaceId` (STRING).
 * ==========================================================================*/
export async function removeKnowledge(id, workspaceId) {
  // Validação defensiva UUID (mínimo 16 caracteres, pode ser mais rigoroso com regex se quiser)
  if (!id || typeof id !== "string" || id.length < 16) {
    throw new Error("id inválido (esperado UUID string).");
  }
  if (!workspaceId) throw new Error("workspaceId obrigatório");

  // Apaga o registro do conhecimento vinculado ao workspace/campanha
  await prisma.ragKnowledge.deleteMany({
    where: { id, workspaceId: String(workspaceId) }
  });
}
