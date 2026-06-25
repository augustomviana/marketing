/**
 * backend/src/jobs/gmapExtractWorker.js
 * -----------------------------------------------------------------------------
 * Worker BullMQ para processar jobs de extração Google Maps (fila 'gmap-extract').
 * 
 * - Atualizado: Agora utiliza API oficial do Google Places via extractFromGMap().
 * - Atualiza status granular (progresso, statusDetail, log) a cada etapa.
 * - Registra logs e auditoria no banco para rastreabilidade total.
 * - NÃO depende de Socket.IO! Totalmente isolado do contexto de WebSocket.
 * - Mantém compatibilidade total com módulos legados.
 * - Respeita flag cancelled para interrupção limpa.
 * -----------------------------------------------------------------------------
 */

import { Worker } from 'bullmq';
import { prisma } from '../prisma.js';
import { extractFromGMap } from '../services/gmapScraperService.js'; // ✅ Atualizado: agora usa API oficial
import { redisConfig } from '../config/redisConfig.js';

/**
 * Helper: Adiciona um log step-by-step na extração (sem sobrescrever o histórico)
 */
async function appendExtractionLog(extractionId, logEntry) {
  const extraction = await prisma.gMapExtraction.findUnique({
    where: { id: extractionId },
    select: { log: true }
  });

  let logs = [];
  if (extraction && Array.isArray(extraction.log)) {
    logs = extraction.log;
  }

  logs.push({ ...logEntry, timestamp: new Date() });

  await prisma.gMapExtraction.update({
    where: { id: extractionId },
    data: { log: logs }
  });
}

/**
 * Helper: Verifica se a extração foi cancelada
 * Retorna booleano e lança erro para interromper o job caso cancelado
 */
async function checkIfCancelled(extractionId) {
  const extraction = await prisma.gMapExtraction.findUnique({
    where: { id: extractionId },
    select: { cancelled: true }
  });
  if (extraction?.cancelled) {
    throw new Error('Extração cancelada pelo usuário.');
  }
}

export const gmapExtractWorker = new Worker(
  'gmap-extract',
  async (job) => {
    const { extractionId, searchTerm, userId } = job.data;
    let progress = 0;
    let stepMsg = "Iniciando job de extração...";

    try {
      await prisma.gMapExtraction.update({
        where: { id: extractionId },
        data: {
          status: 'RUNNING',
          startedAt: new Date(),
          statusDetail: stepMsg,
          progress,
          log: [{ timestamp: new Date(), step: 'START', message: stepMsg }],
          cancelled: false
        }
      });

      await prisma.auditLog.create({
        data: {
          userId,
          action: 'GMAP_EXTRACTION_STARTED',
          entity: 'GMapExtraction',
          entityId: extractionId,
          payload: { searchTerm, jobId: job.id }
        }
      });

      await checkIfCancelled(extractionId);

      // ✅ Substituição do scraping: uso da API oficial
      let totalLeads = 0;
      await extractFromGMap(
        { extractionId, searchTerm, userId },
        async ({ name }, index) => {
          await checkIfCancelled(extractionId);

          totalLeads = index + 1;
          progress = undefined; // API não informa total esperado
          stepMsg = `Extraindo lead ${totalLeads}`;

          await prisma.gMapExtraction.update({
            where: { id: extractionId },
            data: { progress, statusDetail: stepMsg }
          });

          await appendExtractionLog(extractionId, {
            step: "EXTRACT_LEAD",
            message: `Lead extraído: ${name || "[sem nome]"}`
          });
        }
      );

      stepMsg = "Extração concluída!";
      progress = 100;

      await prisma.gMapExtraction.update({
        where: { id: extractionId },
        data: {
          status: 'FINISHED',
          finishedAt: new Date(),
          totalLeads,
          statusDetail: stepMsg,
          progress
        }
      });

      await appendExtractionLog(extractionId, {
        step: 'FINISHED',
        message: stepMsg
      });

      await prisma.auditLog.create({
        data: {
          userId,
          action: 'GMAP_EXTRACTION_FINISHED',
          entity: 'GMapExtraction',
          entityId: extractionId,
          payload: { jobId: job.id, totalLeads }
        }
      });

      return { extractionId, status: 'FINISHED', totalLeads, progress };

    } catch (error) {
      if (error.message === 'Extração cancelada pelo usuário.') {
        stepMsg = "Extração cancelada pelo usuário.";
        await prisma.gMapExtraction.update({
          where: { id: extractionId },
          data: {
            status: 'FAILED',
            erroMsg: stepMsg,
            finishedAt: new Date(),
            statusDetail: stepMsg,
            progress
          }
        });

        await appendExtractionLog(extractionId, {
          step: 'CANCELLED',
          message: stepMsg
        });

        return { extractionId, status: 'CANCELLED', message: stepMsg };
      }

      stepMsg = "Erro: " + (error.message || "Falha desconhecida");
      await prisma.gMapExtraction.update({
        where: { id: extractionId },
        data: {
          status: 'FAILED',
          erroMsg: error.message,
          finishedAt: new Date(),
          statusDetail: stepMsg,
          progress
        }
      });

      await appendExtractionLog(extractionId, {
        step: 'ERROR',
        message: stepMsg,
        error: error.message || String(error)
      });

      await prisma.auditLog.create({
        data: {
          userId,
          action: 'GMAP_EXTRACTION_FAILED',
          entity: 'GMapExtraction',
          entityId: extractionId,
          payload: { error: error.message, stack: error.stack, jobId: job.id }
        }
      });

      throw error;
    }
  },
  {
    connection: redisConfig,
    concurrency: 2
  }
);
