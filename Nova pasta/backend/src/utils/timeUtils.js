// backend/src/utils/timeUtils.js

// Converte um ISO local (America/Sao_Paulo) para UTC e formata para Calendar
import { DateTime } from 'luxon';

const TZ = 'America/Sao_Paulo';

export function toUtcRangeFromLocalISO(startLocalISO, durationMinutes) {
  const start = DateTime.fromISO(startLocalISO, { zone: TZ });
  const end = start.plus({ minutes: durationMinutes });
  return {
    startUtc: start.toUTC().toISO(),
    endUtc: end.toUTC().toISO(),
    startCalendar: { dateTime: start.toISO(), timeZone: TZ },
    endCalendar: { dateTime: end.toISO(), timeZone: TZ },
  };
}
