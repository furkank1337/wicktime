import { CALENDAR_URL, SYNC_MIN_INTERVAL_MS } from '../config';
import { mergeCalendar, parseCalendarFile } from '../engine';
import { getState, setState } from './store';

export const remoteConfigured = !CALENDAR_URL.includes('YOUR_');

/**
 * Conditional GET (ETag) of calendar.json. 304 costs nothing; 200 replaces the
 * future part of the cache (moved / cancelled releases disappear) and prunes the past.
 */
export async function syncCalendar(force = false): Promise<'skipped' | 'not-modified' | 'updated' | 'error'> {
  // Offline by default: nothing is requested unless the user opted in (Settings → Calendar data).
  if (!remoteConfigured || !getState().settings.calendarSync) return 'skipped';
  const cache = getState().calendar;
  const now = Date.now();
  if (!force && now - cache.lastAttempt < SYNC_MIN_INTERVAL_MS) return 'skipped';
  setState({ sync: { running: true } });
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15_000);
    const res = await fetch(CALENDAR_URL, {
      headers: cache.source === 'remote' && cache.etag ? { 'If-None-Match': cache.etag } : {},
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (res.status === 304) {
      setState({ calendar: { ...cache, lastSync: now, lastAttempt: now }, sync: { running: false } });
      return 'not-modified';
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const incoming = parseCalendarFile(await res.json());
    if (incoming.length === 0) throw new Error('Takvim boş geldi');
    setState({
      calendar: {
        etag: res.headers.get('ETag') ?? undefined,
        lastSync: now,
        lastAttempt: now,
        source: 'remote',
        events: mergeCalendar(cache.events, incoming, now),
      },
      sync: { running: false },
    });
    return 'updated';
  } catch (e) {
    setState({ calendar: { ...cache, lastAttempt: now }, sync: { running: false, error: e instanceof Error ? e.message : String(e) } });
    return 'error';
  }
}
