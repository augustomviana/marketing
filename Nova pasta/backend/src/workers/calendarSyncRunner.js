
//backend/src/workers/calendarSyncRunner.js


import { prisma } from '../prisma.js';
import { getAuthorizedClient } from '../services/google/googleAuthService.js';
import { syncUserCalendar } from '../services/google/googleCalendarService.js';

export async function syncAllUsersOnce() {
  const tokens = await prisma.googleOAuthToken.findMany({ where: { provider: 'google' } });
  for (const t of tokens) {
    try {
      const { oauth2 } = await getAuthorizedClient({ userId: t.userId, workspaceId: t.workspaceId });
      await syncUserCalendar({ oauth2, tokenRecord: t });
    } catch (e) {
      console.error('[CalendarSync][User]', t.userId, e.message);
    }
  }
}

export async function runSyncNowForCurrentUser(req, res) {
  try {
    const { oauth2, record } = await getAuthorizedClient({ userId: req.user.id, workspaceId: req.user.workspaceId });
    const r = await syncUserCalendar({ oauth2, tokenRecord: record });
    return res.json({ success: true, ...r });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
