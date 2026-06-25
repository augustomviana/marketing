/**
 * backend/src/jobs/gmapExtractQueue.js
 * ----------------------------------------------------------------
 * Fila BullMQ exclusiva para processar jobs de extração do Google Maps (GMap Extractor).
 * 
 * Objetivo:
 * - Gerenciar, enfileirar e regular todos os jobs de scraping de estabelecimentos do Google Maps,
 *   garantindo controle de concorrência, retry, backoff e resiliência.
 * - Permite desacoplar a submissão da extração (REST/Sockets) do processamento real do scraping,
 *   facilitando escalabilidade e monitoramento.
 * - Toda extração iniciada pelo usuário (via API) é agendada aqui.
 * 
 * Configuração:
 * - Nome da fila: "gmap-extract" (conforme checklist e padrão do sistema)
 * - Rate limit: Máximo de 2 jobs em paralelo por minuto (ajuste conforme a capacidade do ambiente)
 * - Job Options: 3 tentativas, backoff exponencial de 30s, remove completados, mantém falhas para auditoria
 * 
 * Dependências:
 * - BullMQ: Biblioteca de filas/queues robusta baseada em Redis
 * - redisConfig: Configuração de conexão centralizada com Redis (ajuste o caminho conforme seu projeto)
 */

import { Queue } from 'bullmq';
import { redisConfig } from '../config/redisConfig.js'; // ajuste caminho se necessário

// Instancia a fila BullMQ para extração de Google Maps
export const gmapExtractQueue = new Queue('gmap-extract', {
  connection: redisConfig,
  defaultJobOptions: {
    attempts: 3, // Até 3 tentativas em caso de falha
    backoff: {
      type: 'exponential',
      delay: 30000, // 30 segundos de espera entre tentativas
    },
    removeOnComplete: true, // Limpa jobs concluídos automaticamente
    removeOnFail: false,    // Mantém jobs com falha para análise/auditoria
  },
  limiter: {
    max: 2,        // Limita a execução simultânea (concorrência) para proteger VPS/IP
    duration: 60000, // por 60 segundos (1 minuto)
  },
});
