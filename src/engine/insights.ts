import { fmtTime, startOfDay, toZoned, type ZoneId } from './tz';
import { SESSIONS } from './definitions';
import { es, eventKey, eventName, holidayName, type Lang } from './i18n';
import type { CalendarEvent, Conflict, Holiday, WindowInstance } from './types';

const MIN = 60_000;
const DAY = 86_400_000;

/** High/medium news that lands inside a killzone or within ±15 min of a session open. */
export function findConflicts(windows: WindowInstance[], events: CalendarEvent[], zone: ZoneId, use24h = true, lang: Lang = 'en'): Conflict[] {
  const s = es(lang);
  const out: Conflict[] = [];
  for (const e of events) {
    if (e.impact === 'low') continue;
    for (const w of windows) {
      const inKz = w.def.kind === 'killzone' && e.t >= w.start && e.t < w.end;
      const nearOpen = w.def.kind === 'session' && Math.abs(e.t - w.start) <= 15 * MIN;
      if (!inKz && !nearOpen) continue;
      const when = fmtTime(zone, e.t, use24h);
      const en = `${e.ccy} ${eventName(e, lang)}`;
      out.push({ id: `cf:${w.key}:${e.id}`, window: w, event: e, text: inKz ? s.inKz(w.def.label, en, when) : s.nearOpen(w.def.label, en, when) });
    }
  }
  return out.sort((a, b) => a.event.t - b.event.t);
}

/** 00:00 of the following zone-local day (handles 23h/25h DST days). */
export function nextDayStart(zone: ZoneId, dayStart: number): number {
  return startOfDay(zone, dayStart + DAY + 3 * 3_600_000);
}

/** Morning brief body for the zone-local day starting at dayStart. */
export function briefText(
  dayStart: number,
  windows: WindowInstance[],
  events: CalendarEvent[],
  holidays: Holiday[],
  conflicts: Conflict[],
  zone: ZoneId,
  use24h = true,
  lang: Lang = 'en',
): { title: string; body: string } {
  const s = es(lang);
  const dayEnd = nextDayStart(zone, dayStart);
  const inDay = (t: number) => t >= dayStart && t < dayEnd;
  const parts: string[] = [];
  const news = events.filter((e) => inDay(e.t) && e.impact === 'high').sort((a, b) => a.t - b.t);
  if (news.length) parts.push(news.map((e) => `${e.ccy} ${eventName(e, lang)} ${fmtTime(zone, e.t, use24h)}${e.approx ? '~' : ''}`).join(', '));
  else parts.push(s.noNews);
  const opens = windows.filter((w) => w.def.kind === 'session' && inDay(w.start) && (w.def.id === 'london' || w.def.id === 'newyork'));
  for (const o of opens) parts.push(`${o.def.label} ${fmtTime(zone, o.start, use24h)}`);
  if (!news.some((e) => eventKey(e) === 'fomc')) parts.push(s.noFomc);
  const hol = holidays.filter((h) => h.start < dayEnd && h.end > dayStart);
  const us = hol.find((h) => h.market === 'US');
  parts.push(us ? s.usHol(holidayName(us, lang)) : s.noUsHol);
  const uk = hol.find((h) => h.market === 'UK');
  if (uk) parts.push(s.ukHol(holidayName(uk, lang)));
  const cf = conflicts.filter((c) => inDay(c.event.t));
  if (cf.length) parts.push(s.conflicts(cf.length));
  return { title: s.briefTitle, body: parts.join(' • ') };
}

/** Monday 00:00 (zone-local) of the week containing t. */
export function weekStart(zone: ZoneId, t: number): number {
  const p = toZoned(zone, t);
  const back = (p.dow + 6) % 7;
  return startOfDay(zone, startOfDay(zone, t) - back * DAY + 3 * 3_600_000);
}

export function sessionDefById(id: string) {
  return SESSIONS.find((x) => x.id === id);
}
