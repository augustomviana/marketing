
//backend/sync-calendar.worker.js


import 'dotenv/config';
import { syncAllUsersOnce } from './src/workers/calendarSyncRunner.js';

const INTERVAL_MS = 5 * 60 * 1000; // 5 minutos

async function loop() {
  try {
    await syncAllUsersOnce();
  } catch (e) {
    console.error('[CalendarSyncWorker][ERR]', e.message);
  } finally {
    setTimeout(loop, INTERVAL_MS);
  }
}

console.log('Calendar Sync Worker iniciado…');
loop();
