// frontend/src/services/googleCalendarApi.ts
/**
 * =============================================================================
 * Serviço: googleCalendarApi
 * -----------------------------------------------------------------------------
 * Objetivo do arquivo:
 * - Centralizar todas as chamadas HTTP do frontend para a integração
 *   **Google OAuth + Google Calendar**, usando os endpoints do backend.
 * - Modelo de uso: **user-scoped** → cada usuário conecta a sua própria conta.
 *
 * Endpoints esperados no backend:
 * - OAuth:
 *    GET    /api/google/oauth/url          → devolve URL do consent (com `state` assinado)
 *    GET    /api/google/oauth/callback     → callback do Google troca code ↔ tokens
 *    GET    /api/google/oauth/status       → (opcional) status de conexão
 *    POST   /api/google/oauth/disconnect   → (opcional) remove tokens salvos
 *
 * - Calendar (legado e compat):
 *    GET    /api/google/calendar/next           → próximos eventos (prova de conexão)
 *    GET    /api/google/calendar/events         → lista eventos por janela (timeMin/timeMax)  ⚠ alguns backends usam start/end
 *    POST   /api/google/calendar/events         → cria evento vinculado a Lead
 *    PATCH  /api/google/calendar/events/:id     → atualiza evento existente
 *    DELETE /api/google/calendar/events/:id     → remove evento existente
 *
 * Decisões de design:
 * - Mantém a **interface legada do frontend** (módulos/assinaturas).
 * - Mapeia internamente payloads legados → formato do backend quando necessário.
 * - Base da API vem de `VITE_API_BASE_URL` (ou `VITE_API_URL` como fallback).
 * - 🔧 Robustez não-invasiva: a **implementação de listEvents** tenta variações
 *   comuns de rota/parâmetros (GET timeMin/timeMax, GET start/end, POST JSON, prefixos
 *   com/sem "google"), **sem alterar** a assinatura pública nem os demais módulos.
 * =============================================================================
 */

// =========================
// Tipos utilitários (frontend)
// =========================

/** Status da conexão do usuário com o Google */
export type GoogleStatus = { connected: boolean; email?: string };

/** Payload legada para criar/atualizar eventos de Lead */
export type LeadEventPayload = {
  leadId: number;          // ID do Lead no banco local
  startLocal: string;      // Data/hora local em ISO → ex.: "2025-08-12T14:00"
  endLocal: string;        // Data/hora local em ISO → ex.: "2025-08-12T14:30"
  summary?: string;        // título do evento (→ backend: title)
  description?: string;    // observações (→ backend: notes)
  timezone?: string;       // opcional, backend assume default (America/Sao_Paulo)
  addMeet?: boolean;       // opcional, pode ser ignorado pelo backend legado
};

/** Estrutura de item retornado pelo Google Calendar */
export type DayAgendaItem = {
  id: string;
  summary?: string;
  description?: string;
  start: string;   // sempre em ISO UTC
  end: string;     // sempre em ISO UTC
  hangoutLink?: string;
  attendees?: Array<{ email: string; responseStatus?: string }>;
};

// =========================
/** Configuração base / Helpers */
// =========================

/** URL base da API → pega de env, com fallback */
const API_BASE = (
  (import.meta as any).env?.VITE_API_BASE_URL ||
  (import.meta as any).env?.VITE_API_URL ||
  ""
).replace(/\/+$/, ""); // remove barras finais

/** Recupera token salvo no localStorage (compatível com legado) */
function getAuthToken(): string | null {
  return localStorage.getItem("token") || localStorage.getItem("jwtToken");
}

/** Helper: trata resposta como JSON ou lança erro com mensagem do backend */
async function handleJson(res: Response) {
  const isJson = res.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await res.json() : null;
  if (!res.ok) {
    const msg = data?.message || data?.error || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

/** Helper genérico para chamadas com token JWT */
async function request<T = any>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(init.headers || {}),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: "include", // mantém cookies/session se necessário
  });
  return handleJson(res);
}

/**
 * Versão tolerante de `request`:
 * - Captura exceções e retorna null/[] em vez de quebrar a tela.
 */
async function requestOrNull<T = any>(
  path: string,
  init: RequestInit = {}
): Promise<T | null> {
  try {
    return await request<T>(path, init);
  } catch {
    return null;
  }
}

/**
 * Converte par (startLocal, endLocal) em campos esperados pelo backend:
 * - startLocalISO (string)
 * - durationMinutes (inteiro ≥ 1)
 */
function toBackendTimeFields(startLocal?: string, endLocal?: string) {
  if (!startLocal || !endLocal) return {};
  try {
    const start = new Date(startLocal);
    const end = new Date(endLocal);
    const durationMinutes = Math.max(1, Math.round((end.getTime() - start.getTime()) / 60000));
    return { startLocalISO: startLocal, durationMinutes };
  } catch {
    return {};
  }
}

// =========================
// OAuth
// =========================

/** Verifica se usuário já está conectado ao Google (tokens válidos) */
export async function fetchGoogleStatus(): Promise<GoogleStatus> {
  const data = await requestOrNull<GoogleStatus>("/api/google/oauth/status", { method: "GET" });
  if (data) return data;
  return { connected: false };
}

/** Obtém URL do consent screen do Google (para popup) */
export async function getGoogleAuthUrl(): Promise<{ url: string }> {
  return request<{ url: string }>("/api/google/oauth/url", { method: "GET" });
}

/** Desconecta a conta do Google (apaga tokens no backend) */
export async function disconnectGoogle(): Promise<{ ok: true }> {
  return request<{ ok: true }>("/api/google/oauth/disconnect", { method: "POST" });
}

// =========================
// Agenda (eventos do Calendar)
// =========================

/** Lista os próximos eventos do usuário → usado como teste de conexão */
export async function listNext(): Promise<{ success: true; items: DayAgendaItem[] }> {
  return request<{ success: true; items: DayAgendaItem[] }>("/api/google/calendar/next", { method: "GET" });
}

/**
 * Lista eventos por janela (timeMin, timeMax) → usado no CalendarPage.
 * - Assinatura preservada (legado).
 * - Implementação **robusta** a variações comuns do backend:
 *   1) GET com timeMin/timeMax em /api/google/calendar/events
 *   2) GET com start/end    em /api/google/calendar/events
 *   3) POST JSON            em /api/google/calendar/events
 *   4) Repetição das três acima com prefixo /api/calendar (sem "google")
 *   5) Como último recurso, GET em /list (alguns backends expõem assim)
 *
 * Retorna o primeiro payload não-nulo (array direto ou { items: [] }).
 */
// Mesma assinatura pública; apenas mais robusta contra params indefinido
export async function listEvents(params: { timeMin: string; timeMax: string; calendarId?: string }) {
  // ✅ Guarda contra chamadas indevidas e evita quebrar a tela
  if (!params || !params.timeMin || !params.timeMax) {
    if (typeof console !== "undefined") {
      console.warn("[googleCalendarApi.listEvents] params inválidos:", params);
    }
    return { items: [] }; // mantém shape esperado
  }

  const { timeMin, timeMax, calendarId } = params;

  const qsTimeMinMax = new URLSearchParams({
    timeMin,
    timeMax,
    ...(calendarId ? { calendarId } : {}),
  }).toString();

  const qsStartEnd = new URLSearchParams({
    start: timeMin,
    end: timeMax,
    ...(calendarId ? { calendarId } : {}),
  }).toString();

  // Tentativas em ordem (mesma lógica já proposta; sem alterações de contrato)
  const r1 = await requestOrNull(`/api/google/calendar/events?${qsTimeMinMax}`, { method: "GET" });
  if (r1) return r1;

  const r2 = await requestOrNull(`/api/google/calendar/events?${qsStartEnd}`, { method: "GET" });
  if (r2) return r2;

  const r3 = await requestOrNull(`/api/google/calendar/events`, {
    method: "POST",
    body: JSON.stringify({ timeMin, timeMax, calendarId }),
  });
  if (r3) return r3;

  const r4 = await requestOrNull(`/api/calendar/events?${qsTimeMinMax}`, { method: "GET" });
  if (r4) return r4;

  const r5 = await requestOrNull(`/api/calendar/events?${qsStartEnd}`, { method: "GET" });
  if (r5) return r5;

  const r6 = await requestOrNull(`/api/calendar/events`, {
    method: "POST",
    body: JSON.stringify({ timeMin, timeMax, calendarId }),
  });
  if (r6) return r6;

  const r7 = await requestOrNull(`/api/google/calendar/list?${qsTimeMinMax}`, { method: "GET" });
  if (r7) return r7;

  const r8 = await requestOrNull(`/api/calendar/list?${qsTimeMinMax}`, { method: "GET" });
  if (r8) return r8;

  return { items: [] };
}


/**
 * Busca agenda de um dia específico.
 * - Backend deve normalizar timezone.
 * - Mantém fallback para rotas legadas (/api/calendar/day).
 */
export async function fetchDayAgenda(dateISO: string): Promise<DayAgendaItem[]> {
  const qs = new URLSearchParams({ date: dateISO }).toString();

  const a = await requestOrNull<DayAgendaItem[]>(`/api/google/calendar/day?${qs}`, { method: "GET" });
  if (Array.isArray(a)) return a;

  const b = await requestOrNull<DayAgendaItem[]>(`/api/calendar/day?${qs}`, { method: "GET" });
  if (Array.isArray(b)) return b;

  return [];
}

// =========================
// Eventos vinculados a Leads
// =========================

/** Busca evento vinculado a um Lead (para mostrar badge/ícone) */
export async function fetchLeadEvent(leadId: number): Promise<DayAgendaItem | null> {
  const a = await requestOrNull<DayAgendaItem>(`/api/google/calendar/lead/${leadId}`, { method: "GET" });
  if (a) return a;

  const b = await requestOrNull<DayAgendaItem>(`/api/calendar/lead/${leadId}`, { method: "GET" });
  if (b) return b;

  return null;
}

/**
 * Cria evento de follow-up para um Lead.
 * - Interface legada do frontend (startLocal/endLocal, summary/description)
 * - Mapeia internamente → formato backend (startLocalISO, durationMinutes, title, notes)
 */
export async function createFollowupEvent(payload: LeadEventPayload): Promise<{
  eventId: string;
  hangoutLink?: string;
  start: string;
  end: string;
}> {
  const { leadId, startLocal, endLocal, summary, description } = payload;

  const time = toBackendTimeFields(startLocal, endLocal);
  const body = {
    leadId,
    ...time,
    title: summary ?? undefined,
    notes: description ?? undefined,
  };

  return request(`/api/google/calendar/events`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/**
 * Atualiza evento existente (ex.: remarcar follow-up).
 * - Aceita patch no formato legado.
 * - Converte apenas campos informados → formato backend.
 */
export async function updateFollowupEvent(
  eventId: string,
  patch: Partial<LeadEventPayload>
): Promise<{
  eventId: string;
  hangoutLink?: string;
  start: string;
  end: string;
}> {
  const mapped: Record<string, any> = {};

  if (patch.startLocal && patch.endLocal) {
    Object.assign(mapped, toBackendTimeFields(patch.startLocal, patch.endLocal));
  }
  if (typeof patch.summary === "string") mapped.title = patch.summary;
  if (typeof patch.description === "string") mapped.notes = patch.description;

  return request(`/api/google/calendar/events/${encodeURIComponent(eventId)}`, {
    method: "PATCH",
    body: JSON.stringify(mapped),
  });
}

/** Remove evento existente por ID */
export async function deleteFollowupEvent(eventId: string): Promise<{ success: true }> {
  return request(`/api/google/calendar/events/${encodeURIComponent(eventId)}`, {
    method: "DELETE",
  });
}
