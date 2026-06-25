// backend/src/routes/googleRoutes.js
/**
 * =============================================================================
 * Router: googleRoutes (ESM)
 * -----------------------------------------------------------------------------
 * Objetivo
 * - Expor rotas de integração com Google (OAuth + Calendar) de forma **user-scoped**:
 *   cada usuário autoriza e usa **apenas** o próprio calendário.
 *
 * Como é montado
 * - Em `server.js`, este router deve ser montado em: `app.use('/api/google', googleRoutes)`.
 * - Por isso, **NÃO** prefixamos as rotas internas com `/api/google/*` aqui.
 *
 * Ordem dos middlewares (importante)
 * - `authMiddleware`: autentica a requisição e popula `req.user`.
 * - `requireUserGoogleToken`: garante que o usuário autenticado **conectou** o Google (tem token).
 *   Use **apenas** nas rotas que acessam Calendar; **não** use no callback de OAuth.
 *
 * Notas de segurança
 * - O endpoint `/oauth/url` requer login para gerar `state` amarrado ao `req.user`.
 * - O endpoint `/oauth/callback` **não exige login** (o Google chama sem Authorization),
 *   mas valida o `state` no controller para vincular corretamente ao usuário.
 * - As rotas de Calendar são protegidas por ambos: `authMiddleware` + `requireUserGoogleToken`.
 *
 * [ATUALIZAÇÃO]
 * - Adicionados os endpoints:
 *   • GET /oauth/status         → status de conexão do Google do usuário atual
 *   • GET /calendar/day         → agenda do dia (lista eventos do dia)
 * =============================================================================
 */

import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.js';
import { requireUserGoogleToken } from '../middlewares/requireUserGoogleToken.js';
import { googleDisconnect } from '../controllers/googleOAuthController.js';

import {
  getGoogleAuthUrl,
  googleOAuthCallback,
} from '../controllers/googleOAuthController.js';

import {
  // ✅ novos handlers usados pelo frontend (Agenda do dia)
  oauthStatus,
  getCalendarDay,

  // ✅ já existentes
  createEventForLead,
  updateEventForLead,
  deleteEventForLead,
  listNextEvents, // prova de conexão
} from '../controllers/googleCalendarController.js';

import { runSyncNowForCurrentUser } from '../workers/calendarSyncRunner.js';

const router = Router();

/* ============================================================================
 * OAuth (fluxo de consentimento)
 * --------------------------------------------------------------------------
 * /oauth/url      -> Gera URL do Google com `state` assinado (requer login)
 * /oauth/callback -> Recebe `code` do Google, troca por tokens (sem login)
 * ========================================================================== */

// ✅ Precisa de login para gerar `state` atrelado ao usuário.
router.get('/oauth/url', authMiddleware, getGoogleAuthUrl);

// ✅ Callback do Google: **não use authMiddleware** (chamado pelo Google sem bearer).
router.get('/oauth/callback', googleOAuthCallback);

// ✅ [NOVO] Status da conexão OAuth do usuário atual
// - Requer estar logado (para sabermos qual usuário consultar).
// - NÃO usa `requireUserGoogleToken`, pois justamente verifica se há token.
router.get('/oauth/status', authMiddleware, oauthStatus);

router.post('/oauth/disconnect', authMiddleware, requireUserGoogleToken, googleDisconnect);

/* ============================================================================
 * Calendar (operações do usuário autenticado)
 * --------------------------------------------------------------------------
 * - Todas exigem: login + token Google do **próprio usuário**
 * - `requireUserGoogleToken` verifica existência do token por (provider='google', userId)
 * ========================================================================== */

// ✅ [NOVO] Agenda do dia (lista eventos do calendário "primary" no dia informado)
router.get(
  '/calendar/day',
  authMiddleware,
  requireUserGoogleToken,
  getCalendarDay
);

// ✅ Listar próximos eventos do calendário "primary" (valida a conexão)
router.get(
  '/calendar/next',
  authMiddleware,
  requireUserGoogleToken,
  listNextEvents
);

// Criar evento atrelado a um Lead (no calendário do usuário logado)
router.post(
  '/calendar/events',
  authMiddleware,
  requireUserGoogleToken,
  createEventForLead
);

// Atualizar evento do Lead (por googleEventId)
router.patch(
  '/calendar/events/:id',
  authMiddleware,
  requireUserGoogleToken,
  updateEventForLead
);

// Excluir evento do Lead (por googleEventId)
router.delete(
  '/calendar/events/:id',
  authMiddleware,
  requireUserGoogleToken,
  deleteEventForLead
);

// Disparar um sync on-demand dos eventos do **usuário atual**
router.post(
  '/calendar/sync/run',
  authMiddleware,
  requireUserGoogleToken,
  runSyncNowForCurrentUser
);



export default router;
