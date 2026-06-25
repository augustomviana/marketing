/**
 * =============================================================================
 * backend/src/config/bullmq.js
 * -----------------------------------------------------------------------------
 * Configuração central de conexão BullMQ (Redis) — ESM/CommonJS compatível.
 * =============================================================================
 */

import BullMQ from 'bullmq';

const { Queue, Worker, QueueScheduler } = BullMQ; // <- desestrutura o default

// Configuração de conexão Redis usada por BullMQ
const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: process.env.REDIS_PASSWORD || undefined,
};

/**
 * Retorna a configuração de conexão Redis usada por BullMQ.
 */
export function getBullConnection() {
  return redisConfig;
}

/**
 * Cria uma fila (Queue) BullMQ padrão.
 */
export function createQueue(name) {
  return new Queue(name, { connection: getBullConnection() });
}

/**
 * Cria um Worker BullMQ padrão.
 */
export function createWorker(name, processor, opts = {}) {
  return new Worker(name, processor, {
    connection: getBullConnection(),
    ...opts,
  });
}

/**
 * Cria um QueueScheduler BullMQ padrão.
 */
export function createQueueScheduler(name) {
  return new QueueScheduler(name, { connection: getBullConnection() });
}
