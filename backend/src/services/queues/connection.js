// backend/src/services/queues/connection.js

/**
 * =============================================================================
 * Redis Connection Compartilhada (BullMQ)
 * =============================================================================
 * OBJETIVO:
 * - Fornecer uma única instância de conexão Redis para ser usada por todas
 *   as filas e workers BullMQ do sistema.
 * - Configurado com `maxRetriesPerRequest: null`, obrigatório para BullMQ Worker.
 *
 * =============================================================================
 */

import IORedis from 'ioredis';

export const redisConnection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});