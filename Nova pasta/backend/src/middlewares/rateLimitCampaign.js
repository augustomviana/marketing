/**
 * Middleware profissional para rate limit/throttling de disparos em massa de campanhas.
 * Usa Redis para contagem por chave composta (campanha, usuário, endpoint, janela de tempo).
 * Retorna 429 com retryAfter (em segundos) se limite for atingido.
 */

import Redis from 'ioredis';
import { logAudit } from '../services/auditService.js';

const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379
});

/**
 * @param {string} action - Chave para endpoint (ex: 'send-mass', 'resend-failed')
 * @param {object} options - { window: seconds, max: int }
 */
export function rateLimitCampaign(action, options = { window: 3600, max: 2000 }) {
  return async function (req, res, next) {
    const userId = req.user?.id || 'anon';
    const campaignId = req.params.id || 'global';
    const key = `ratelimit:${action}:camp${campaignId}:user${userId}`;

    // Incrementa contador e define expiração (se não existir)
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, options.window);

    if (count > options.max) {
      // Descobre quanto tempo falta para expirar o bloqueio
      const retryAfter = await redis.ttl(key);

      // Loga tentativa bloqueada para auditoria/rastreamento
      await logAudit?.({
        userId,
        action: `rate_limit_${action}`,
        entity: 'campaign',
        entityId: campaignId,
        payload: { limit: options.max, window: options.window, ip: req.ip, retryAfter }
      });

      return res.status(429).json({
        error: 'Limite de envio em massa excedido. Aguarde antes de tentar novamente.',
        detail: `Limite: ${options.max} envios por ${options.window / 60} minutos.`,
        retryAfter // <-- frontend pode exibir contador regressivo!
      });
    }

    next();
  }
}
