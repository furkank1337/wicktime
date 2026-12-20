import type { CalendarEvent, Impact } from './types';

export type CalendarFile = {
  v: number;
  generatedAt: string;
  events: { id: string; t: number; ccy: string; name: string; impact: Impact; src?: string; approx?: boolean }[];
};

export type CalendarCache = {
  etag?: string;
  lastSync: number; // ms
  lastAttempt: number; // ms
  source: 'seed' | 'remote';
  events: CalendarEvent[];
};

const KEEP_PAST_MS = 24 * 3_600_000;
const IMPACTS: Impact[] = ['high', 'medium', 'low'];

/** Validates the published JSON (seconds-based `t`) and returns ms-based events. Throws on bad shape. */
/** Last high-impact event in the data: the date the calendar can be trusted until. */
export function coverageEnd(events: CalendarEvent[]): number {
  let end = 0;
  for (const e of events) if (e.impact === 'high' && e.t > end) end = e.t;
  return end;
}

export function parseCalendarFile(json: unknown): CalendarEvent[] {
  const f = json as CalendarFile;
  if (!f || typeof f !== 'object' || !Array.isArray(f.events)) throw new Error('calendar: events[] yok');
  const out: CalendarEvent[] = [];
  for (const e of f.events) {
    if (typeof e?.id !== 'string' || typeof e.t !== 'number' || typeof e.name !== 'string' || typeof e.ccy !== 'string') continue;
    if (!IMPACTS.includes(e.impact)) continue;
    out.push({ id: e.id, t: e.t * 1000, ccy: e.ccy, name: e.name, impact: e.impact, src: e.src, approx: e.approx || undefined });
  }
  return out;
}

/**
 * Replace-by-source semantics: the remote file is authoritative for every event it
 * covers, so future events missing from it (cancelled / moved ids) disappear.
 * Past events older than 24h are dropped.
 */
export function mergeCalendar(prev: CalendarEvent[], incoming: CalendarEvent[], now: number): CalendarEvent[] {
  const byId = new Map<string, CalendarEvent>();
  for (const e of incoming) byId.set(e.id, e);
  // keep recently-past events we had that the new file no longer lists (UI "açıklandı" state)
  for (const e of prev) if (!byId.has(e.id) && e.t <= now && e.t > now - KEEP_PAST_MS) byId.set(e.id, e);
  return prune(Array.from(byId.values()), now);
}

export function prune(events: CalendarEvent[], now: number): CalendarEvent[] {
  return events.filter((e) => e.t > now - KEEP_PAST_MS).sort((a, b) => a.t - b.t);
}

export function eventsBetween(events: CalendarEvent[], from: number, to: number): CalendarEvent[] {
  return events.filter((e) => e.t >= from && e.t < to);
}
