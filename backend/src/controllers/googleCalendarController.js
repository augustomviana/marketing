// backend/src/controllers/googleCalendarController.js
/**
 * =============================================================================
 * Controller: googleCalendarController (user-scoped)
 * -----------------------------------------------------------------------------
 * - Mantém handlers legados (next/create/update/delete).
 * - Adiciona:
 *   • GET /oauth/status   → oauthStatus
 *   • GET /calendar/day   → getCalendarDay (retorna ARRAY de itens do dia)
 * =============================================================================
 */
import { google } from 'googleapis';
import { getAuthorizedClient } from '../services/google/googleAuthService.js';
import {
  createLeadEvent,
  updateLeadEvent,
  deleteLeadEvent,
} from '../services/google/googleCalendarService.js';

const TZ = 'America/Sao_Paulo';

/** Utilitário: intervalo UTC para um dia local -03:00 */
function rangeISOForDay(dateStr /* YYYY-MM-DD */) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr))) {
    throw new Error('Invalid date format, expected YYYY-MM-DD');
  }
  const startISO = new Date(`${dateStr}T00:00:00-03:00`).toISOString();
  const endISO   = new Date(`${dateStr}T23:59:59-03:00`).toISOString();
  return { startISO, endISO };
}

/**
 * GET /api/google/oauth/status
 * Resposta: { connected: boolean, email?: string }
 * Observação: email pode não estar disponível (não salvamos no token).
 */
export async function oauthStatus(req, res) {
  try {
    const userId = req?.user?.id;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    try {
      await getAuthorizedClient({ userId });
      return res.json({ connected: true });
    } catch {
      return res.json({ connected: false });
    }
  } catch (err) {
    console.error('[google.oauthStatus] error:', err);
    return res.status(500).json({ error: 'Failed to load Google OAuth status' });
  }
}

/**
 * GET /api/google/calendar/day?date=YYYY-MM-DD
 * IMPORTANTE: retorna **ARRAY** de itens (shape esperado pelo frontend).
 */
export async function getCalendarDay(req, res) {
  try {
    const userId = req?.user?.id;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const date = String(req.query.date || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Missing or invalid ?date=YYYY-MM-DD' });
    }

    const { oauth2 } = await getAuthorizedClient({ userId });
    const calendar = google.calendar({ version: 'v3', auth: oauth2 });
    const { startISO, endISO } = rangeISOForDay(date);

    const r = await calendar.events.list({
      calendarId: 'primary',
      timeMin: startISO,
      timeMax: endISO,
      singleEvents: true,
      orderBy: 'startTime',
      timeZone: TZ,
      maxResults: 250,
    });

    const items = (r.data.items || []).map((ev) => ({
      id: ev.id,
      summary: ev.summary || '(Sem título)',
      description: ev.description || undefined,
      start: ev.start?.dateTime || ev.start?.date || null,
      end: ev.end?.dateTime || ev.end?.date || null,
      hangoutLink:
        ev.hangoutLink ||
        ev.conferenceData?.entryPoints?.find((p) => p.entryPointType === 'video')?.uri ||
        undefined,
      attendees: ev.attendees || [],
    }));

    // ⚠️ O frontend espera um ARRAY direto, não um objeto envelope.
    return res.json(items);
  } catch (err) {
    const msg = err?.message || 'DAY_AGENDA_ERROR';
    const code = /GOOGLE_OAUTH_NOT_CONNECTED|Unauthorized/i.test(msg) ? 403 : 500;
    console.error('[google.getCalendarDay] error:', err);
    return res.status(code).json({ error: msg });
  }
}

/* =============================================================================
 * LEGADOS (mantidos como estavam)
 * ========================================================================== */

/** GET /api/google/calendar/next */
export async function listNextEvents(req, res) {
  try {
    const { oauth2 } = await getAuthorizedClient({ userId: req.user.id });
    const calendar = google.calendar({ version: 'v3', auth: oauth2 });

    const nowIso = new Date().toISOString();
    const r = await calendar.events.list({
      calendarId: 'primary',
      timeMin: nowIso,
      maxResults: 10,
      singleEvents: true,
      orderBy: 'startTime',
      timeZone: TZ,
    });

    const items = (r.data.items || []).map((ev) => ({
      id: ev.id,
      summary: ev.summary || '(Sem título)',
      start: ev.start?.dateTime || ev.start?.date || null,
      end: ev.end?.dateTime || ev.end?.date || null,
      hangoutLink:
        ev.hangoutLink ||
        ev.conferenceData?.entryPoints?.find((p) => p.entryPointType === 'video')?.uri ||
        undefined,
      attendees: ev.attendees || [],
      status: ev.status || 'confirmed',
    }));

    return res.json({ success: true, items });
  } catch (e) {
    const msg = e?.message || 'LIST_NEXT_EVENTS_ERROR';
    const code = String(msg).includes('GOOGLE_OAUTH_NOT_CONNECTED') ? 428 : 500;
    return res.status(code).json({ error: msg });
  }
}

/** POST /api/google/calendar/events */
export async function createEventForLead(req, res) {
  try {
    const { leadId, startLocalISO, durationMinutes, title, notes } = req.body;
    if (!leadId || !startLocalISO || !durationMinutes) {
      return res.status(400).json({ error: 'INVALID_INPUT' });
    }

    const { oauth2 } = await getAuthorizedClient({ userId: req.user.id });

    const { event, db, meetLink } = await createLeadEvent({
      oauth2,
      userId: req.user.id,
      workspaceId: req.user.workspaceId,
      lead: { id: leadId }, // o service resolve/valida
      input: { startLocalISO, durationMinutes, title, notes },
    });

    return res.json({
      eventId: event.id,
      hangoutLink: meetLink || event.hangoutLink || null,
      start: event.start?.dateTime || event.start?.date || null,
      end: event.end?.dateTime || event.end?.date || null,
      db,
    });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}

/** PATCH /api/google/calendar/events/:id */
export async function updateEventForLead(req, res) {
  try {
    const { id } = req.params;
    const { startLocalISO, durationMinutes, title, notes } = req.body;
    if (!id) return res.status(400).json({ error: 'MISSING_ID' });

    const { oauth2 } = await getAuthorizedClient({ userId: req.user.id });

    const { event, meetLink } = await updateLeadEvent({
      oauth2,
      workspaceId: req.user.workspaceId,
      userId: req.user.id,
      googleEventId: id,
      input: { startLocalISO, durationMinutes, title, notes },
    });

    return res.json({
      eventId: event.id,
      hangoutLink: meetLink || event.hangoutLink || null,
      start: event.start?.dateTime || event.start?.date || null,
      end: event.end?.dateTime || event.end?.date || null,
    });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}

/** DELETE /api/google/calendar/events/:id */
export async function deleteEventForLead(req, res) {
  try {
    const { id } = req.params;
    const { oauth2 } = await getAuthorizedClient({ userId: req.user.id });
    await deleteLeadEvent({ oauth2, googleEventId: id });
    return res.json({ success: true });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
