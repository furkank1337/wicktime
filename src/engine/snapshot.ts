import { startOfDay } from './tz';
import { KILLZONES, SESSIONS } from './definitions';
import { holidaysBetween } from './holidays';
import { closedSpans, nextWeeklyClose, windowInstances } from './timeline';
import type { Settings } from './settings';
import type { CalendarEvent } from './types';
import { eventName, holidayName } from './i18n';

const DAY = 86_400_000;
const sec = (ms: number) => Math.round(ms / 1000);

/**
 * Everything the native widgets / Live Activity need, precomputed in UTC seconds.
 * Native code only compares instants against "now" and draws – all session, DST
 * and holiday logic stays in this single TypeScript engine.
 */
export type WidgetSnapshot = {
  v: 1;
  generatedAt: number;
  validUntil: number;
  /** IANA zone used to lay out the 24h bar, or "device". */
  displayZone: string;
  use24h: boolean;
  mutedUntil: number;
  weeklyClose: number;
  windows: { id: string; k: 's' | 'k'; label: string; short: string; color: string; s: number; e: number; hol?: 1 }[];
  news: { id: string; t: number; label: string; ccy: string; imp: 'h' | 'm' }[];
  closed: { s: number; e: number }[];
  holidays: { s: number; e: number; label: string; kind: string }[];
  /** Widget palette (from the active app theme). */
  theme?: WidgetTheme;
  /** Localized widget strings (native code has no i18n of its own). */
  str?: WidgetStrings;
};

export type WidgetTheme = { bg: string; text: string; sub: string; accent: string; rail: string; now: string; dark: boolean };
export type WidgetStrings = {
  closed: string; // "Market closed"
  opensAt: string; // "Opens"
  noSession: string; // "No session"
  next: string; // "Next"
  ends: string; // "ends"
  holiday: string; // "holiday"
  muted: string; // "muted"
  openApp: string; // "Open the app to update"
  title: string; // "Sessions"
};

export function buildSnapshot(now: number, s: Settings, events: CalendarEvent[], days = 8, extras: { theme?: WidgetTheme; str?: WidgetStrings } = {}): WidgetSnapshot {
  const from = startOfDay(s.displayZone, now) - DAY;
  const to = from + (days + 1) * DAY;
  const holidays = holidaysBetween(from, to);
  const defs = [...SESSIONS.filter((d) => s.sessionsOn.includes(d.id)), ...KILLZONES.filter((d) => s.killzonesOn.includes(d.id))];
  const wins = windowInstances(defs, from, to, holidays);
  return {
    v: 1,
    generatedAt: sec(now),
    validUntil: sec(to - DAY),
    displayZone: s.displayZone,
    use24h: s.use24h,
    mutedUntil: sec(s.mutedUntil),
    weeklyClose: sec(nextWeeklyClose(now)),
    windows: wins.map((w) => ({
      id: w.def.id,
      k: w.def.kind === 'session' ? 's' : 'k',
      label: w.def.label,
      short: w.def.short,
      color: w.def.color,
      s: sec(w.start),
      e: sec(w.end),
      ...(w.holiday ? { hol: 1 as const } : {}),
    })),
    news: events
      .filter((e) => e.t >= from && e.t < to && e.impact !== 'low')
      .map((e) => ({ id: e.id, t: sec(e.t), label: eventName(e, s.language), ccy: e.ccy, imp: e.impact === 'high' ? ('h' as const) : ('m' as const) })),
    closed: closedSpans(from, to).map((c) => ({ s: sec(c.start), e: sec(c.end) })),
    holidays: holidays.map((h) => ({ s: sec(h.start), e: sec(h.end), label: holidayName(h, s.language), kind: h.kind })),
    ...extras,
  };
}
