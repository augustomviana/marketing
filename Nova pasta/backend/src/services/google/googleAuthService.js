// backend/src/services/google/googleAuthService.js
/**
 * =============================================================================
 * Serviço: googleAuthService
 * -----------------------------------------------------------------------------
 * Objetivo:
 * - Gerar URL de consentimento OAuth (Google Calendar).
 * - Trocar "code" por tokens e persistir criptografado (user-scoped).
 * - Entregar um cliente OAuth2 autorizado (com refresh automático persistente).
 *
 * Mantido (LEGADO)
 * - Uso de prisma e de utilitários enc/dec (chaveados por OAUTH_CRYPTO_KEY).
 * - Troca de código diretamente via oauth2.getToken(code).
 *
 * Atualizações (compatíveis e sem quebrar a lógica existente)
 * - [NOVO] Escopos padrão mínimos (events + readonly), com override por GOOGLE_SCOPES.
 * - [HARDEN] Leitura de env *dentro* das funções; erros claros se faltar algo.
 * - [HARDEN] setCredentials só injeta campos existentes (evita lixo).
 * - [AJUSTE] Upsert e consultas **user-scoped** via índice composto
 *            `@@unique([userId, provider], name: "userId_provider")`.
 *            (⚠ se seu schema usar outro nome, ajuste o `where` indicado nos comentários.)
 * - [NOVO] Persistência automática no refresh de tokens via oauth2.on('tokens').
 * - [NOVO] Função de revogação/limpeza `disconnectForUser` (user-scoped).
 * =============================================================================
 */

import 'dotenv/config';
import { google } from 'googleapis';
import { prisma } from '../../prisma.js';
import { enc, dec } from '../../utils/cryptoUtils.js';

// -----------------------------------------------------------------------------
// ⚙️ Escopos padrão (mínimo necessário).
//    - Somente leitura: defina GOOGLE_SCOPES="https://www.googleapis.com/auth/calendar.readonly"
//    - Criação/edição:   "https://www.googleapis.com/auth/calendar.events"
//    Mantemos ambos por padrão para cobrir leitura + criação/edição.
// -----------------------------------------------------------------------------
const DEFAULT_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.readonly',
];

/** [HARDEN] Constrói OAuth2 client com env válidas */
function buildOAuthClient() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) {
    throw new Error('Missing GOOGLE_CLIENT_ID/SECRET/REDIRECT_URI');
  }
  return new google.auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI);
}

/** [HARDEN] Decodifica somente se houver valor; engole erros e retorna undefined */
function safeDec(value) {
  try {
    if (!value) return undefined;
    const out = dec(value);
    return out || undefined;
  } catch {
    return undefined;
  }
}

/**
 * getAuthUrl
 * -----------------------------------------------------------------------------
 * Retorna a URL de consentimento do Google (offline + prompt=consent).
 * Aceita (opcionalmente) { state, loginHint } — compatível com o controller legado.
 */
export function getAuthUrl({ state, loginHint } = {}) {
  const rawScopes = process.env.GOOGLE_SCOPES?.trim();
  const scopes = rawScopes ? rawScopes.split(/\s+/) : DEFAULT_SCOPES;

  const oauth2 = buildOAuthClient();

  const params = {
    access_type: 'offline',        // garante refresh_token na 1ª vez
    prompt: 'consent',             // força consent para capturar refresh_token
    include_granted_scopes: true,  // reusa permissões já concedidas
    scope: scopes,
  };

  if (state) params.state = state;              // [LEGADO+NOVO] `state` assinado vindo do controller
  if (loginHint) params.login_hint = loginHint; // [NOVO] sugerir e-mail/conta

  return oauth2.generateAuthUrl(params);
}

/**
 * exchangeCodeAndPersist
 * -----------------------------------------------------------------------------
 * Troca o authorization code por tokens e persiste (upsert) de forma **user-scoped**.
 * Chave única: (userId, provider="google") — índice composto `userId_provider`.
 *
 * ⚠ Se seu schema Prisma tiver NOME DIFERENTE do índice composto, ajuste:
 *    where: { userId_provider: { userId, provider: 'google' } }  ← (padrão deste repo)
 *    // where: { provider_userId: { provider: 'google', userId } }  ← (variante comum)
 */
export async function exchangeCodeAndPersist({ code, userId, workspaceId = null }) {
  if (!code) throw new Error('MISSING_CODE');
  if (!userId) throw new Error('MISSING_USER_ID');

  const oauth2 = buildOAuthClient();

  // Troca o code por tokens no Google
  const { tokens } = await oauth2.getToken(code);
  // tokens: { access_token, refresh_token, id_token, scope, token_type, expiry_date }

  // 🔐 Criptografa antes de persistir (enc usa OAUTH_CRYPTO_KEY)
  const payload = {
    accessToken: enc(tokens.access_token || ''),      // pode vir vazio em renovações
    refreshToken: enc(tokens.refresh_token || ''),    // idem
    idToken: enc(tokens.id_token || ''),              // opcional; útil para claims/email
    tokenType: tokens.token_type || null,
    scope: tokens.scope || null,
    expiryDate: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
    // email: (opcional) você pode extrair do id_token se quiser, mantendo compat
  };

  // [AJUSTE] Upsert ancorado no índice composto (userId, provider)
  //          — evita PrismaClientValidationError do where inválido.
  await prisma.googleOAuthToken.upsert({
    where: {
      // 🟩 use ESTE se seu schema tem @@unique([userId, provider], name: "userId_provider")
      userId_provider: { userId, provider: 'google' },

      // 🟨 Se seu schema tiver a variante invertida (com nome "provider_userId"),
      //     troque a linha acima por:
      // provider_userId: { provider: 'google', userId },
    },
    create: {
      userId,
      provider: 'google',
      workspaceId,         // ⚠️ mantenha se o campo existir no seu modelo
      ...payload,
    },
    update: {
      // Atualizamos somente campos voláteis
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken,
      idToken: payload.idToken,
      tokenType: payload.tokenType,
      scope: payload.scope,
      expiryDate: payload.expiryDate,
      // email: ...,        // inclua se estiver armazenando
      // workspaceId,       // só se fizer sentido atualizar
    },
  });

  return true;
}

/**
 * getAuthorizedClient
 * -----------------------------------------------------------------------------
 * Retorna um OAuth2 client autenticado (user-scoped) e o registro do token.
 * - Busca APENAS por (userId, provider="google") via índice composto.
 * - Instala listener para persistir tokens/expiração ao receber refresh.
 */
export async function getAuthorizedClient({ userId, onTokenRefresh } = {}) {
  if (!userId) throw new Error('MISSING_USER_ID');

  // [AJUSTE] Consulta pelo mesmo índice composto do upsert
  const record = await prisma.googleOAuthToken.findUnique({
    where: {
      // 🟩 padrão deste repo:
      userId_provider: { userId, provider: 'google' },

      // 🟨 variante comum (se seu schema assim definir):
      // provider_userId: { provider: 'google', userId },
    },
  });

  if (!record) throw new Error('GOOGLE_OAUTH_NOT_CONNECTED');

  const oauth2 = buildOAuthClient();

  // Monta credenciais de forma defensiva
  const creds = {};
  const at = safeDec(record.accessToken);
  const rt = safeDec(record.refreshToken);
  const idt = safeDec(record.idToken);

  if (at)  creds.access_token = at;
  if (rt)  creds.refresh_token = rt;
  if (idt) creds.id_token = idt;
  if (record.tokenType)  creds.token_type = record.tokenType;
  if (record.expiryDate) creds.expiry_date = new Date(record.expiryDate).getTime();

  oauth2.setCredentials(creds);

  // [NOVO] Persistência automática de refresh
  oauth2.on('tokens', async (t) => {
    try {
      const patch = {};
      if (t.access_token) patch.accessToken = enc(t.access_token);
      if (t.refresh_token) patchRefreshToken();
      if (t.expiry_date)  patch.expiryDate  = new Date(t.expiry_date);

      function patchRefreshToken() {
        // refresh_token vem raramente; quando vier, persistimos
        patch.refreshToken = enc(t.refresh_token);
      }

      if (Object.keys(patch).length) {
        await prisma.googleOAuthToken.update({
          where: {
            // 🟩 padrão (userId, provider)
            userId_provider: { userId, provider: 'google' },
            // 🟨 alternativa se seu schema usar provider_userId:
            // provider_userId: { provider: 'google', userId },
          },
          data: patch,
        });
        if (typeof onTokenRefresh === 'function') onTokenRefresh();
      }
    } catch (e) {
      // Mantemos a sessão mesmo se falhar a persistência do refresh;
      // o próximo ciclo de tokens tentará novamente.
      console.error('[OAuthRefreshPersist][WARN]', e?.message || e);
    }
  });

  return { oauth2, record };
}

/**
 * disconnectForUser
 * -----------------------------------------------------------------------------
 * [NOVO] Revoga tokens no Google (best-effort) e remove o registro user-scoped.
 * Mantém compatibilidade: ignora erros de revogação (token já inválido, etc.).
 */
export async function disconnectForUser({ userId }) {
  if (!userId) throw new Error('MISSING_USER_ID');
  const { oauth2 } = await getAuthorizedClient({ userId });

  try {
    if (oauth2.credentials.access_token) {
      await oauth2.revokeToken(oauth2.credentials.access_token);
    }
  } catch {}
  try {
    if (oauth2.credentials.refresh_token) {
      await oauth2.revokeToken(oauth2.credentials.refresh_token);
    }
  } catch {}

  await prisma.googleOAuthToken.delete({
    where: { userId_provider: { userId, provider: 'google' } },
    // Se seu schema usar a variante:
    // where: { provider_userId: { provider: 'google', userId } },
  });

  return true;
}
