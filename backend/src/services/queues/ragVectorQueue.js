// backend/src/services/queues/ragVectorQueue.js

/**
 * =============================================================================
 * Fila BullMQ para Vetorização de Conhecimento RAG
 * =============================================================================
 * OBJETIVO:
 * - Criar e exportar a fila BullMQ responsável por processar jobs de vetorização
 *   de conhecimento (RAG) de forma assíncrona.
 * - Esta fila será usada pelo serviço `knowledgeUploaderService.js` para enfileirar
 *   documentos recém-enviados, que serão processados por um worker separado.
 * - Suporta multi-tenant por design (workspaceId incluído no job).
 *
 * =============================================================================
 */

import { Queue } from 'bullmq';
import { redisConnection } from './connection.js'; // Conexão centralizada com maxRetriesPerRequest: null

// ✅ Corrigido: nome da fila deve bater com o que o worker escuta
export const ragVectorQueue = new Queue('rag-vectorize', {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: true, // Remove após sucesso
    removeOnFail: false,    // Mantém em caso de erro para depuração
    attempts: 3,            // Tenta até 3 vezes
    backoff: {
      type: 'exponential',
      delay: 3000           // Delay entre tentativas
    }
  }
});
