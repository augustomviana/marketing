/**
 * =============================================================================
 * backend/src/services/rag/vectorRagService.js
 * -----------------------------------------------------------------------------
 * Serviço de busca semântica RAG (Retrieval-Augmented Generation) usando pgvector.
 *
 * Objetivo:
 * - Realizar buscas semânticas (por similaridade vetorial) na base do tenant.
 * - Retornar os conteúdos mais relevantes para um texto/pergunta de consulta.
 * - Base para a estratégia RAG: resgatar conhecimento e montar contexto para LLM.
 *
 * Detalhes:
 * - Usa embeddings do provedor configurado (OpenAI, Gemini, Local, etc.).
 * - Calcula similaridade (ex.: cosseno) via extensão pgvector.
 * - Suporta multi-tenant via `workspaceId`.
 *
 * =============================================================================
 *
 * [ATUALIZAÇÃO 2025-08-16]
 * - 🔧 **Escopo por campanha:** agora a busca exige `campaignId` e filtra por `k."campaignId"`.
 * - 🧮 **Métrica consistente:** uso de `<=>` (cosine distance) + `similarity = 1 - distance`.
 * - 🏷️ **Status e integridade:** busca somente conhecimentos `k."status"='VECTORIZED'`
 *   e vetores `v."status"='READY'` com `embedding_vector` **não nulo**.
 * - ⚙️ **Parâmetros:** `topK` respeita `process.env.RAG_TOPK` (fallback para 5).
 *
 * ⚠️ Compatibilidade preservada:
 * - A coluna legada `embedding` (float[]) continua existindo; passamos a consultar
 *   a coluna real `embedding_vector` (tipo `vector`) para melhor precisão/performance.
 * - O formato de retorno `{ success, results: [...] }` é mantido.
 * =============================================================================
 */

import { prisma } from '../../prisma.js';
import { getEmbeddingsFromProvider } from '../ia/embeddingProvider.js';

/**
 * Realiza busca semântica na base vetorial do tenant.
 *
 * @param {Object} params
 * @param {string} params.workspaceId        - ID do tenant/workspace (obrigatório)
 * @param {string|number} params.campaignId  - ID da campanha para escopo do RAG (obrigatório)
 * @param {string} params.queryText          - Texto ou pergunta para busca semântica (obrigatório)
 * @param {number} [params.topK=5]           - Quantos resultados trazer (default: ENV RAG_TOPK ou 5)
 * @returns {Promise<{ success: boolean, results?: Array<{
 *    knowledgeId: string,
 *    sourceType: string,
 *    sourceName: string,
 *    text: string,
 *    vectorId: string,
 *    similarity: number
 * }>, reason?: string }>}
 */
export async function searchKnowledgeByVector({
  workspaceId,
  campaignId,
  queryText,
  topK = Number(process.env.RAG_TOPK || 5),
}) {
  if (!workspaceId || !campaignId || !queryText) {
    return { success: false, reason: 'MISSING_REQUIRED_FIELDS' };
  }

  try {
    // 1) Gera embedding da query (mesmo provider/dimensão dos vetores salvos)
    const queryEmbedding = await getEmbeddingsFromProvider({
      text: queryText,
      workspaceId,
    });

    if (!Array.isArray(queryEmbedding) || queryEmbedding.length === 0) {
      return { success: false, reason: 'EMBEDDING_ERROR' };
    }

    // 2) Busca ANN via pgvector com métrica de cosseno
    //    - Ordena por distância cosseno ASC (`<=>`)
    //    - Calcula similaridade como (1 - distance) ∈ [0,1]
    //    - Restringe por workspace + campanha + status + vetor existente
    //
    // Observação:
    // - Mantemos $queryRawUnsafe + placeholders ($1..$4) conforme padrão deste projeto.
    const results = await prisma.$queryRawUnsafe(
      `
      SELECT
        k.id AS "knowledgeId",
        k.sourceType,
        k.sourceName,
        k.rawText,
        v.id AS "vectorId",
        1 - (v.embedding_vector <=> $1::vector) AS similarity
      FROM "RagVector" v
      JOIN "RagKnowledge" k ON k.id = v."knowledgeId"
      WHERE v."workspaceId" = $2
        AND k."campaignId" = $3
        AND k."status" = 'VECTORIZED'
        AND v."status" = 'READY'
        AND v.embedding_vector IS NOT NULL
      ORDER BY v.embedding_vector <=> $1::vector ASC
      LIMIT $4
      `,
      // Parâmetros:
      // $1: embedding da query (array numérico compatível com ::vector)
      // $2: workspaceId
      // $3: campaignId
      // $4: topK
      queryEmbedding,
      workspaceId,
      campaignId,
      topK
    );

    // 3) Normaliza o retorno no formato já esperado pelos chamadores legados
    return {
      success: true,
      results: (Array.isArray(results) ? results : []).map((r) => ({
        knowledgeId: r.knowledgeId,
        sourceType: r.sourceType,
        sourceName: r.sourceName,
        text: r.rawText,
        vectorId: r.vectorId,
        similarity: Number(r.similarity),
      })),
    };
  } catch (err) {
    console.error('❌ [vectorRagService] Falha na busca semântica:', err);
    return { success: false, reason: 'SEARCH_ERROR' };
  }
}
