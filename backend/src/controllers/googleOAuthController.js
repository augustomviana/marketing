// backend/src/controllers/googleOAuthController.js
/**
 * =============================================================================
 * Controller: googleOAuthController
 * -----------------------------------------------------------------------------
 * Objetivo
 * - Expor endpoint para obter a URL de consentimento do Google (OAuth).
 * - Tratar o callback do OAuth, trocar "code" por tokens e persistir de forma
 *   user-scoped (por usuário vinculado via `state`).
 *
 * Mantido (LEGADO)
 * - Serviços existentes:
 *     • getAuthUrl()                 → monta a URL base do OAuth (sem state/login_hint)
 *     • exchangeCodeAndPersist(...)  → troca o code por tokens e persiste
 *
 * Melhorias (compatíveis, sem quebrar legado)
 * - [NOVO] `state` assinado (anti-CSRF) com HMAC-SHA256, via ENCRYPTION_SECRET_KEY.
 * - [NOVO] `login_hint` com e-mail do usuário para UX.
 * - [NOVO] CSP apenas no callback com **nonce** (evita erro de CSP sem relaxar global).
 * - [AJUSTE] `postMessage` para origem **validada** via FRONTEND_ORIGINS.
 * - [FIX]   Injeções no <script> via JSON.stringify (evita "Invalid token").
 * - [FIX]   Respostas HTML com charset explícito UTF-8.
 * =============================================================================
 */

import crypto from 'crypto';
import { getAuthUrl, exchangeCodeAndPersist } from '../services/google/googleAuthService.js';

/* ========================================================================== */
/* Utilidades internas                                                        */
/* ========================================================================== */

function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

/** [NOVO] HMAC-SHA256 do state */
function signState(payloadObj, secret) {
  const data = base64url(JSON.stringify(payloadObj));
  const sig = crypto
    .createHmac('sha256', secret)
    .update(data)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  return `${data}.${sig}`;
}

/** [NOVO] Verifica/decodifica state assinado; lança se inválido */
function verifyState(state, secret) {
  if (!state) return null;
  const [data, sig] = String(state).split('.');
  if (!data || !sig) throw new Error('STATE_INVALID_FORMAT');

  const expected = crypto
    .createHmac('sha256', secret)
    .update(data)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');

  if (sig !== expected) throw new Error('STATE_SIGNATURE_MISMATCH');

  const json = Buffer.from(data.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString();
  return JSON.parse(json);
}

/** [AJUSTE] Resolve ORIGIN permitida a partir de FRONTEND_ORIGINS (sem wildcard) */
function getAllowedOrigin(req) {
  const list = (process.env.FRONTEND_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  const reqOrigin = req.headers.origin;
  if (reqOrigin && list.includes(reqOrigin)) return reqOrigin;
  return list[0] || 'https://repconecta.repagil.com.br';
}

/** [NOVO] Define CSP com nonce **apenas** nesta resposta do callback */
function setCallbackCsp(res, nonce) {
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      // [FIX] permitir somente este script inline via nonce (sem 'unsafe-inline')
      `script-src 'self' 'nonce-${nonce}'`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self' data:",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
      'upgrade-insecure-requests',
    ].join('; ')
  );
}

/** [NOVO] Sanitiza para texto (fora do <script>) */
function escText(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/* ========================================================================== */
/* Handlers                                                                   */
/* ========================================================================== */

/**
 * GET /api/google/oauth/url
 * Retorna URL de consentimento com:
 *   - [NOVO] state assinado (u, w, ts) se ENCRYPTION_SECRET_KEY existir.
 *   - [NOVO] login_hint com e-mail do usuário.
 */
export async function getGoogleAuthUrl(req, res) {
  try {
    const baseUrl = getAuthUrl(); // legado

    const params = [];
    const secret = process.env.ENCRYPTION_SECRET_KEY || null;

    if (secret && req.user?.id) {
      const state = signState(
        { u: req.user.id, w: req.user.workspaceId ?? null, ts: Date.now() },
        secret
      );
      params.push(`state=${encodeURIComponent(state)}`);
    }

    if (req.user?.email) {
      params.push(`login_hint=${encodeURIComponent(req.user.email)}`);
    }

    const sep = baseUrl.includes('?') ? '&' : '?';
    const url = params.length ? `${baseUrl}${sep}${params.join('&')}` : baseUrl;

    return res.json({ url });
  } catch (err) {
    console.error('[googleOAuthController.getGoogleAuthUrl] error:', err);
    return res
      .status(500)
      .json({ error: 'AUTH_URL_ERROR', details: err?.message || String(err) });
  }
}

/**
 * GET /api/google/oauth/callback?code=...&state=...
 * Fluxo:
 *   1) [NOVO] valida/decodifica state (se houver chave e state).
 *   2) Extrai userId/workspaceId do state (fallback em query → legado).
 *   3) Troca `code` por tokens e persiste (serviço legado).
 *   4) [NOVO] Responde HTML mínimo com CSP/nonce e <script> inline seguro que:
 *        - envia postMessage (origem validada) e tenta window.close().
 *        - mostra fallback textual.
 *
 * Observação: não exige JWT (Google chama direto).
 */
export async function googleOAuthCallback(req, res) {
  const ORIGIN = getAllowedOrigin(req); // destino do postMessage

  try {
    const { code, state } = req.query;
    if (!code) return res.status(400).send('Missing code.');

    // [NOVO] valida o state se chave e state estiverem presentes
    const secret = process.env.ENCRYPTION_SECRET_KEY || null;
    let parsedState = null;
    if (secret && state) {
      parsedState = verifyState(state, secret); // lança se inválido
    }

    const userId = parsedState?.u || req.query.userId;
    const workspaceId = parsedState?.w || req.query.workspaceId || null;
    if (!userId) return res.status(400).send('Missing user context.');

    // [LEGADO] troca/persistência (service já usa OAUTH_CRYPTO_KEY internamente)
    await exchangeCodeAndPersist({ code, userId, workspaceId });

    // [FIX] CSP com nonce e charset explícito
    const nonce = crypto.randomBytes(16).toString('base64');
    setCallbackCsp(res, nonce);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');

    // [FIX] usa JSON.stringify para injetar strings JS seguras (sem aspas manuais)
    const originJs = JSON.stringify(ORIGIN);
    const okText = escText('Conectado. Você pode fechar esta janela.');

    res.status(200).send(`<!doctype html>
<html lang="pt-br">
<head><meta charset="utf-8"><title>Conectado</title></head>
<body style="font-family:system-ui;padding:16px">
<script nonce="${nonce}">
(function () {
  try {
    if (window.opener) {
      window.opener.postMessage({ type: 'google_oauth_success' }, ${originJs});
    }
  } catch (e) {}
  try { window.close(); } catch (e) {}
  document.body.innerHTML = ${JSON.stringify(okText)};
})();
</script>
<noscript>${okText}</noscript>
</body></html>`);
  } catch (err) {
    console.error('[googleOAuthController.googleOAuthCallback] error:', err);

    const nonce = crypto.randomBytes(16).toString('base64');
    setCallbackCsp(res, nonce);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');

    // [FIX] tudo serializado/escapado
    const originJs = JSON.stringify(ORIGIN);
    const safeMsg = escText(err?.message || 'OAuth error');
    const errText = escText('Erro. Você pode fechar esta janela.');

    res.status(500).send(`<!doctype html>
<html lang="pt-br">
<head><meta charset="utf-8"><title>Erro</title></head>
<body style="font-family:system-ui;padding:16px">
<script nonce="${nonce}">
(function () {
  try {
    if (window.opener) {
      window.opener.postMessage({ type: 'google_oauth_error', error: ${JSON.stringify(safeMsg)} }, ${originJs});
    }
  } catch (e) {}
  try { window.close(); } catch (e) {}
  document.body.innerHTML = ${JSON.stringify(errText)};
})();
</script>
<noscript>${errText}</noscript>
</body></html>`);
  }
}
// [NOVO] handler simples
import { disconnectForUser } from '../services/google/googleAuthService.js';

export async function googleDisconnect(req, res) {
  try {
    if (!req?.user?.id) return res.status(401).json({ error: 'Unauthorized' });
    await disconnectForUser({ userId: req.user.id });
    return res.json({ success: true });
  } catch (e) {
    return res.status(500).json({ error: e.message || 'DISCONNECT_ERROR' });
  }
}
