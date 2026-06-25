// backend/src/services/google/googleCalendarService.js

import { google } from 'googleapis';
import { prisma } from '../../prisma.js';
import { toUtcRangeFromLocalISO } from '../../utils/timeUtils.js';

const CALENDAR_ID = 'primary';
const TZ = 'America/Sao_Paulo';

export async function createLeadEvent({ oauth2, userId, workspaceId, lead, input }) {
  const calendar = google.calendar({ version: 'v3', auth: oauth2 });

  const { startLocalISO, durationMinutes, title, notes } = input;
  const { startUtc, endUtc, startCalendar, endCalendar } =
    toUtcRangeFromLocalISO(startLocalISO, durationMinutes);

  const requestId = `lead-${lead.id}-${Date.now()}`; // idempotência p/ Meet

  const eventBody = {
    summary: title || `Follow-up com ${lead.name || lead.phone || lead.email || 'Lead'}`,
    description: notes || '',
    start: startCalendar,
    end: endCalendar,
    attendees: lead.email ? [{ email: lead.email }] : [],
    reminders: { useDefault: true },
    // guardamos mapeamento no evento para facilitar sync reverso
    extendedProperties: {
      private: {
        leadId: String(lead.id),
        workspaceId: String(workspaceId),
        createdBy: String(userId),
      },
    },
    conferenceData: {
      createRequest: { requestId }, // gera Google Meet
    },
  };

  const res = await calendar.events.insert({
    calendarId: CALENDAR_ID,
    conferenceDataVersion: 1,
    requestBody: eventBody,
    sendUpdates: 'all', // envia convite ao attendee
  });

  const ev = res.data;
  const meetLink = ev.hangoutLink || (ev.conferenceData?.entryPoints || [])[0]?.uri || null;

  const saved = await prisma.leadCalendarEvent.create({
    data: {
      leadId: Number(lead.id),
      workspaceId: String(workspaceId),
      userId: String(userId),
      googleCalendarId: CALENDAR_ID,
      googleEventId: ev.id,
      status: 'created',
      startUtc: new Date(startUtc),
      endUtc: new Date(endUtc),
      timezone: TZ,
      hasMeetLink: !!meetLink,
      rawSnapshot: ev,
    },
  });

  return { event: ev, db: saved, meetLink };
}

export async function updateLeadEvent({ oauth2, workspaceId, userId, googleEventId, input }) {
  const calendar = google.calendar({ version: 'v3', auth: oauth2 });
  const { startLocalISO, durationMinutes, title, notes } = input;

  const patchBody = {};
  if (title) patchBody.summary = title;
  if (notes !== undefined) patchBody.description = notes;
  if (startLocalISO && durationMinutes) {
    const { startUtc, endUtc, startCalendar, endCalendar } =
      toUtcRangeFromLocalISO(startLocalISO, durationMinutes);
    patchBody.start = startCalendar;
    patchBody.end = endCalendar;

    await prisma.leadCalendarEvent.update({
      where: { googleEventId },
      data: { startUtc: new Date(startUtc), endUtc: new Date(endUtc), status: 'updated' },
    });
  }

  const res = await calendar.events.patch({
    calendarId: CALENDAR_ID,
    eventId: googleEventId,
    conferenceDataVersion: 1,
    requestBody: patchBody,
    sendUpdates: 'all',
  });

  await prisma.leadCalendarEvent.update({
    where: { googleEventId },
    data: { rawSnapshot: res.data, lastSyncAt: new Date() },
  });

  return res.data;
}

export async function deleteLeadEvent({ oauth2, googleEventId }) {
  const calendar = google.calendar({ version: 'v3', auth: oauth2 });
  await calendar.events.delete({
    calendarId: CALENDAR_ID,
    eventId: googleEventId,
    sendUpdates: 'all',
  });
  await prisma.leadCalendarEvent.update({
    where: { googleEventId },
    data: { status: 'cancelled', lastSyncAt: new Date() },
  });
  return true;
}

// Polling incremental por usuário (usa syncToken salvo)
export async function syncUserCalendar({ oauth2, tokenRecord }) {
  const calendar = google.calendar({ version: 'v3', auth: oauth2 });

  const params = {
    calendarId: CALENDAR_ID,
    singleEvents: true,
    maxResults: 2500,
    showDeleted: true,
  };

  if (tokenRecord.syncToken) {
    params.syncToken = tokenRecord.syncToken;
  } else {
    // Inicial: pegue últimos 60 dias
    const since = new Date();
    since.setDate(since.getDate() - 60);
    params.timeMin = since.toISOString();
  }

  const res = await calendar.events.list(params);
  const items = res.data.items || [];

  for (const it of items) {
    const gid = it.id;
    const status = it.status; // confirmed | cancelled
    const priv = it.extendedProperties?.private || {};
    const leadId = priv.leadId ? Number(priv.leadId) : null;

    if (status === 'cancelled') {
      try {
        await prisma.leadCalendarEvent.update({
          where: { googleEventId: gid },
          data: { status: 'cancelled', rawSnapshot: it, lastSyncAt: new Date() },
        });
      } catch {
        // ignorar se não existir no nosso mapeamento
      }
      continue;
    }

    // só espelhamos se for um evento que identificamos como "do sistema" (tem leadId)
    if (!leadId) continue;

    const startUtc = it.start?.dateTime ? new Date(it.start.dateTime) : null;
    const endUtc = it.end?.dateTime ? new Date(it.end.dateTime) : null;
    const hasMeetLink =
      !!(it.hangoutLink || (it.conferenceData?.entryPoints || [])[0]?.uri);

    await prisma.leadCalendarEvent.upsert({
      where: { googleEventId: gid },
      create: {
        leadId,
        workspaceId: String(tokenRecord.workspaceId),
        userId: String(tokenRecord.userId),
        googleCalendarId: CALENDAR_ID,
        googleEventId: gid,
        status: 'updated',
        startUtc: startUtc || new Date(),
        endUtc: endUtc || new Date(),
        timezone: it.start?.timeZone || 'America/Sao_Paulo',
        hasMeetLink,
        rawSnapshot: it,
        lastSyncAt: new Date(),
      },
      update: {
        status: 'updated',
        startUtc: startUtc || new Date(),
        endUtc: endUtc || new Date(),
        timezone: it.start?.timeZone || 'America/Sao_Paulo',
        hasMeetLink,
        rawSnapshot: it,
        lastSyncAt: new Date(),
      },
    });
  }

  if (res.data.nextSyncToken) {
    await prisma.googleOAuthToken.update({
      where: { userId_workspaceId_provider: { userId: tokenRecord.userId, workspaceId: tokenRecord.workspaceId, provider: 'google' } },
      data: { syncToken: res.data.nextSyncToken, lastSyncAt: new Date() },
    });
  }

  return { processed: items.length, hasNextPage: !!res.data.nextPageToken };
}
