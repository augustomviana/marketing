/**
 * =============================================================================
 * backend/src/middlewares/rateLimiter.js
 * -----------------------------------------------------------------------------
 * Middleware de rate limiting/throttle para proteção de endpoints sensíveis (ex: IA).
 * - Limita número de requisições por IP/usuário por janela de tempo.
 * - Evita abusos, DDoS, ataques de força bruta, controle de custos de API.
 * - Configuração plugável para cada rota.
 * =============================================================================
 */

import rateLimit from 'express-rate-limit';

// Limite padrão: 30 requests por 10 minutos por IP
export const defaultRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutos
  max: 30, // Máximo de 30 requisições por janela
  standardHeaders: true, // Retorna RateLimit-* headers
  legacyHeaders: false,  // Não retorna X-RateLimit-* headers
  message: {
    success: false,
    error: 'Too many requests, please try again later.',
  },
});

// Exemplo de limite mais restritivo para endpoints caros (ex: IA)
export const aiRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hora
  max: 20, // Máximo de 20 requisições IA por hora por IP
  message: {
    success: false,
    error: 'Limite de uso da IA atingido. Tente novamente mais tarde.',
  },
  keyGenerator: (req) => {
    // Usa IP por padrão, mas pode customizar para multi-tenant/userId
    // Exemplo: return req.user?.id || req.ip;
    return req.ip;
  },
});
