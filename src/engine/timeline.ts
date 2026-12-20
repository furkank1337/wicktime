import { addDays, fromZoned, parseHHMM, toZoned } from './tz';
import { FX_WEEK } from './definitions';
import { holidaysBetween } from './holidays';
import type { CalendarEvent, ClosedSpan, Holiday, WindowDef, WindowInstance } from './types';

const DAY = 86_400_000;

/** Weekend spans (Fri 17:00 NY → Sun 17:00 NY) overlapping [from, to). */
export function closedSpans(from: number, to: number): ClosedSpan[] {
  const { hh, mm } = parseHHMM(FX_WEEK.time);
  const out: ClosedSpan[] = [];
  // Walk NY calendar days from a week before `from` and emit each Friday's close.
  const p = toZoned(FX_WEEK.zone, from - 7 * DAY);
  for (let i = 0; i < Math.ceil((to - from) / DAY) + 16; i++) {
    const day = addDays(p.y, p.m, p.d, i);
    const w = new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay();
    if (w !== FX_WEEK.closeDow) continue;
    const start = fromZoned(FX_WEEK.zone, day.y, day.m, day.d, hh, mm);
    const sun = addDays(day.y, day.m, day.d, 2);
    const end = fromZoned(FX_WEEK.zone, sun.y, sun.m, sun.d, hh, mm);
    if (end > from && start < to) out.push({ start, end, reason: 'weekend' });
  }
  return out;
}

export function isMarketOpen(t: number): boolean {
  return !closedSpans(t - DAY, t + DAY).some((c) => t >= c.start && t < c.end);
}

/** Next forex weekly close (Friday 17:00 NY) strictly after t. */
export function nextWeeklyClose(t: number): number {
  return closedSpans(t, t + 9 * DAY).map((c) => c.start).filter((s) => s > t).sort((a, b) => a - b)[0];
}

/** Next forex weekly open (Sunday 17:00 NY) strictly after t. */
export function nextWeeklyOpen(t: number): number {
  return closedSpans(t - 3 * DAY, t + 9 * DAY).map((c) => c.end).filter((s) => s > t).sort((a, b) => a - b)[0];
}

function subtract(span: { start: number; end: number }, closed: ClosedSpan[]): { start: number; end: number }[] {
  let parts = [span];
  for (const c of closed) {
    const next: { start: number; end: number }[] = [];
    for (const p of parts) {
      if (c.end <= p.start || c.start >= p.end) next.push(p);
      else {
        if (c.start > p.start) next.push({ start: p.start, end: c.start });
        if (c.end < p.end) next.push({ start: c.end, end: p.end });
      }
    }
    parts = next;
  }
  return parts.filter((p) => p.end - p.start >= 60_000);
}

/** All instances of the given windows overlapping [from, to), clipped to the forex week. */
export function windowInstances(defs: WindowDef[], from: number, to: number, holidays?: Holiday[]): WindowInstance[] {
  const closed = closedSpans(from - 2 * DAY, to + 2 * DAY);
  const hols = holidays ?? holidaysBetween(from - 2 * DAY, to + 2 * DAY);
  const out: WindowInstance[] = [];
  for (const def of defs) {
    const s = parseHHMM(def.start);
    const e = parseHHMM(def.end);
    const crosses = e.hh * 60 + e.mm <= s.hh * 60 + s.mm;
    const first = toZoned(def.zone, from - 2 * DAY);
    const days = Math.ceil((to - from) / DAY) + 4;
    for (let i = 0; i < days; i++) {
      const d0 = addDays(first.y, first.m, first.d, i);
      const d1 = crosses ? addDays(d0.y, d0.m, d0.d, 1) : d0;
      const start = fromZoned(def.zone, d0.y, d0.m, d0.d, s.hh, s.mm);
      const end = fromZoned(def.zone, d1.y, d1.m, d1.d, e.hh, e.mm);
      if (end <= from || start >= to) continue;
      for (const part of subtract({ start, end }, closed)) {
        if (part.end <= from || part.start >= to) continue;
        const market = def.zone === 'America/New_York' ? 'US' : def.zone === 'Europe/London' ? 'UK' : null;
        const hol = hols.find(
          (h) => h.kind === 'closed' && (h.market === market || (def.kind === 'killzone' && h.market === 'US')) && h.start < part.end && h.end > part.start,
        );
        out.push({ key: `${def.id}@${part.start}`, def, start: part.start, end: part.end, holiday: hol?.name });
      }
    }
  }
  // De-dup (adjacent day walks can produce the same clipped part twice)
  const seen = new Set<string>();
  return out
    .filter((w) => (seen.has(w.key) ? false : (seen.add(w.key), true)))
    .sort((a, b) => a.start - b.start || a.def.id.localeCompare(b.def.id));
}

export function activeAt(instances: WindowInstance[], t: number): WindowInstance[] {
  return instances.filter((w) => t >= w.start && t < w.end);
}

export function nextStart(instances: WindowInstance[], t: number): WindowInstance | undefined {
  return instances.filter((w) => w.start > t).sort((a, b) => a.start - b.start)[0];
}

/** Intervals where two or more sessions overlap (e.g. London–NY). */
export function overlaps(sessions: WindowInstance[]): { start: number; end: number; labels: string[] }[] {
  const pts = Array.from(new Set(sessions.flatMap((s) => [s.start, s.end]))).sort((a, b) => a - b);
  const out: { start: number; end: number; labels: string[] }[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const mid = (pts[i] + pts[i + 1]) / 2;
    const act = sessions.filter((s) => mid >= s.start && mid < s.end);
    if (act.length >= 2) {
      const labels = act.map((a) => a.def.short).sort();
      const last = out[out.length - 1];
      if (last && last.end === pts[i] && last.labels.join() === labels.join()) last.end = pts[i + 1];
      else out.push({ start: pts[i], end: pts[i + 1], labels });
    }
  }
  return out;
}

export function upcomingEvents(events: CalendarEvent[], t: number, impacts: CalendarEvent['impact'][] = ['high']): CalendarEvent[] {
  return events.filter((e) => e.t > t && impacts.includes(e.impact)).sort((a, b) => a.t - b.t);
}
