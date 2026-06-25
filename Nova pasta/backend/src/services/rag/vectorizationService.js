//backend/src/services/rag/vectorizationService.js

/**
 * =============================================================================
 * Serviço de vetorização (embeddings) para pipeline RAG.
 * Agora loga o campaignId de origem (se houver), mas mantém total compatibilidade legacy.
 * =============================================================================
 */

import { prisma } from '../../prisma.js';
import { getEmbeddingsFromProvider } from '../ia/embeddingProvider.js';

/**
 * Vetoriza um registro da base de conhecimento (RagKnowledge)
 *
 * @param {Object} params
 * @param {string} params.knowledgeId     - ID do registro em RagKnowledge
 * @param {string} params.workspaceId     - ID do tenant/workspace
 * @returns {Promise<{ success: boolean, embeddingId?: string, reason?: string }>}
 */
export async function vectorizeKnowledge({ knowledgeId, workspaceId }) {
  // Busca registro na base de conhecimento
  const knowledge = await prisma.ragKnowledge.findUnique({ where: { id: knowledgeId } });
  if (!knowledge) {
    return { success: false, reason: "KNOWLEDGE_NOT_FOUND" };
  }
  if (knowledge.status !== 'PENDING') {
    return { success: false, reason: "ALREADY_VECTORIZED" };
  }

  // Marca se veio de campanha (ou legado)
  const campaignId = knowledge.campaignId ?? null;
  console.log(`[RAG][Vector] Vetorizando: knowledgeId=${knowledgeId}, workspaceId=${workspaceId}, campaignId=${campaignId || 'LEGACY/GERAL'}`);

  try {
    // Chama provider externo ou local para gerar embeddings
    const embeddings = await getEmbeddingsFromProvider({
      text: knowledge.rawText,
      workspaceId
    });

    if (!embeddings || !Array.isArray(embeddings) || embeddings.length === 0) {
      throw new Error("No embeddings generated");
    }

    // Salva os embeddings em tabela vetorial (pgvector)
    const vectorRecord = await prisma.ragVector.create({
      data: {
        knowledgeId,
        workspaceId,
        embedding: embeddings,
        status: 'READY'
        // Se quiser, pode guardar campaignId aqui também, mas não obrigatório
      }
    });

    // Atualiza status do conhecimento para VECTORIZED
    await prisma.ragKnowledge.update({
      where: { id: knowledgeId },
      data: { status: 'VECTORIZED' }
    });

    return { success: true, embeddingId: vectorRecord.id };

  } catch (err) {
    console.error('❌ [vectorizationService] Falha na vetorização:', err);

    // Atualiza status para erro
    await prisma.ragKnowledge.update({
      where: { id: knowledgeId },
      data: { status: 'ERROR' }
    });

    return { success: false, reason: "EMBEDDING_ERROR" };
  }
}
