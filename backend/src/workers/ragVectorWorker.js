// backend/src/workers/ragVectorWorker.js

/**
 * =============================================================================
 * Worker BullMQ - Vetorização de Documentos RAG
 * =============================================================================
 * OBJETIVO:
 * - Consumir jobs da fila 'rag-vectorize' e realizar a vetorização de conhecimento.
 * - Cada job contém `knowledgeId`, que representa um documento a ser processado.
 *
 * ETAPAS:
 *   1. Recupera o texto bruto (`rawText`) do RagKnowledge.
 *   2. Gera o embedding usando o provedor configurado (OpenAI, Gemini, etc.).
 *   3. Persiste vetor no modelo RagVector vinculado ao `workspaceId`.
 *   4. Atualiza o status do documento para VECTORIZED ou ERROR.
 *
 * EXECUÇÃO:
 * - Este worker deve ser executado como processo separado:
 *     $ node backend/src/workers/ragVectorWorker.js
 * - Recomendado usar PM2 ou supervisão via Docker.
 *
 * MELHORIAS:
 * - Conexão Redis agora centralizada em `services/queues/connection.js`.
 * - Função `processVectorizationJob` isolada para clareza e testabilidade.
 *
 * =============================================================================
 */

import 'dotenv/config.js';
import { Worker } from 'bullmq';
import { prisma } from '../prisma.js';
import { getEmbeddingsFromProvider } from '../services/ia/embeddingProvider.js';
import { redisConnection as connection } from '../services/queues/connection.js';

/**
 * Processa um único job de vetorização RAG.
 *
 * @param {import('bullmq').Job} job - Job contendo { knowledgeId }
 */
async function processVectorizationJob(job) {
  const { knowledgeId } = job.data;
  console.log(`🚀 [Vetorização] Iniciando job para knowledgeId=${knowledgeId}`);

  try {
    // 1. Busca o conhecimento associado
    const knowledge = await prisma.ragKnowledge.findUnique({ where: { id: knowledgeId } });

    if (!knowledge) throw new Error(`❌ Documento não encontrado: ${knowledgeId}`);
    if (!knowledge.rawText || knowledge.rawText.trim().length < 10) {
      throw new Error('❌ Texto ausente ou muito curto para vetorização.');
    }

    // 2. Geração do vetor usando provedor configurado (defensivo)
let vector;
try {
  vector = await getEmbeddingsFromProvider({
    text: knowledge.rawText,
    workspaceId: knowledge.workspaceId
  });
} catch (embedErr) {
  // Captura erro do provider: normalmente erro de JSON.parse, rede, quota, etc.
  console.error(`❌ Erro ao obter embedding do provedor para knowledgeId=${knowledgeId}:`, embedErr?.message || embedErr);
  throw new Error(
    `Erro ao processar embedding: ${embedErr?.message || 'Unknown error'}`
  );
}

// Checagem defensiva da resposta
if (
  !vector ||
  !Array.isArray(vector) ||
  !vector.length ||
  !vector.every((n) => typeof n === 'number')
) {
  // Log de diagnóstico
  console.error(
    `[Vetorização] Embedding inválido para knowledgeId=${knowledgeId}:`,
    typeof vector,
    JSON.stringify(vector)?.slice(0, 200)
  );
  throw new Error('❌ Embedding inválido retornado pelo provedor.');
}


    // 3. Persistência do vetor no banco
    await prisma.ragVector.create({
      data: {
        knowledgeId: knowledge.id,
        workspaceId: knowledge.workspaceId,
        embedding: vector
      }
    });

    // 4. Atualiza status do documento
    await prisma.ragKnowledge.update({
      where: { id: knowledge.id },
      data: {
        status: 'VECTORIZED',
        updatedAt: new Date()
      }
    });

    console.log(`✅ Vetorização concluída para "${knowledge.sourceName}"`);

  } catch (err) {
    console.error(`🔥 Erro no job knowledgeId=${knowledgeId}:`, err.message);

    // Atualiza status para ERROR
    await prisma.ragKnowledge.update({
      where: { id: knowledgeId },
      data: {
        status: 'ERROR',
        updatedAt: new Date()
      }
    });
  }
}

// ✅ Registra o worker vinculado à fila 'rag-vectorize'
const worker = new Worker('rag-vectorize', processVectorizationJob, { connection });

// 🎯 Eventos adicionais
worker.on('completed', job => {
  console.log(`🎯 Job ${job.id} finalizado com sucesso.`);
});

worker.on('failed', (job, err) => {
  console.error(`❌ Job ${job.id} falhou:`, err.message);
});
