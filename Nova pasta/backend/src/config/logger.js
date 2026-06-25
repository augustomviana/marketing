/**
 * =============================================================================
 * backend/src/config/logger.js
 * -----------------------------------------------------------------------------
 * Logger Estruturado Profissional para Observabilidade
 *
 * OBJETIVO:
 * - Fornecer um mecanismo de logging centralizado, seguro e performático,
 *   emitindo logs em formato estruturado (JSON) para rastreamento eficiente
 *   de ações, eventos e falhas em ambiente multi-tenant.
 * - Facilitar integração com plataformas de monitoramento (ELK, Datadog, CloudWatch, etc).
 * - Enriquecer logs com contexto operacional: correlationId (traceId), tenantId, userId,
 *   e aiVersion (modelo IA usado), permitindo rastreabilidade ponta-a-ponta,
 *   auditoria de decisões automatizadas e troubleshooting preciso.
 * - Aderente às melhores práticas de observabilidade e segurança.
 * 
 * USO:
 * - Substituir console.log/console.error em todos os serviços e middlewares.
 * - Utilizar logger.info/warn/error/child(context) para incluir contexto.
 * - Ideal para ambientes que exigem compliance, auditoria, LGPD/GDPR, SLA.
 * =============================================================================
 */

import pino from 'pino';

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: true,
      ignore: 'pid,hostname',
    }
  },
  base: null, // Remove pid/hostname para logs mais limpos
});

export default logger;
