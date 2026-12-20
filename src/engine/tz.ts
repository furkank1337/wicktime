/**
 * Dependency-free time zone rules for the zones the engine anchors to.
 *
 * Why not Intl: Hermes' Intl timeZone support differs per platform/version and
 * a wrong offset here means an alarm at the wrong minute. Rules below are the
 * ones in force since US 2007 / EU 1996 / AU 2008 and are verified hour-by-hour
 * against full-ICU Intl in test/tz.test.ts. The device's own zone always comes
 * from the OS (Date#getTimezoneOffset), so a user anywhere is covered.
 */

export type ZoneId =
  | 'America/New_York'
  | 'Europe/London'
  | 'Europe/Berlin'
  | 'Australia/Sydney'
  | 'Asia/Tokyo'
  | 'Europe/Istanbul'
  | 'UTC'
  | 'device';

export const ZONES: ZoneId[] = [
  'America/New_York',
  'Europe/London',
  'Europe/Berlin',
  'Australia/Sydney',
  'Asia/Tokyo',
  'Europe/Istanbul',
  'UTC',
];

const MIN = 60_000;
const HOUR = 3_600_000;

/** Day-of-month of the n-th (1-based) given weekday in a month. month is 1..12. */
export function nthWeekday(year: number, month: number, weekday: number, n: number): number {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
}

/** Day-of-month of the last given weekday in a month. */
export function lastWeekday(year: number, month: number, weekday: number): number {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lastDow = new Date(Date.UTC(year, month - 1, lastDay)).getUTCDay();
  return lastDay - ((lastDow - weekday + 7) % 7);
}

type Rule = { std: number; dst: number; start: (y: number) => number; end: (y: number) => number } | { fixed: number };

// start/end are UTC instants (ms) of the transitions in calendar year y.
const RULES: Record<Exclude<ZoneId, 'device'>, Rule> = {
  'America/New_York': {
    std: -300,
    dst: -240,
    // 2nd Sunday of March, 02:00 EST = 07:00 UTC
    start: (y) => Date.UTC(y, 2, nthWeekday(y, 3, 0, 2), 7),
    // 1st Sunday of November, 02:00 EDT = 06:00 UTC
    end: (y) => Date.UTC(y, 10, nthWeekday(y, 11, 0, 1), 6),
  },
  'Europe/London': {
    std: 0,
    dst: 60,
    start: (y) => Date.UTC(y, 2, lastWeekday(y, 3, 0), 1),
    end: (y) => Date.UTC(y, 9, lastWeekday(y, 10, 0), 1),
  },
  'Europe/Berlin': {
    std: 60,
    dst: 120,
    start: (y) => Date.UTC(y, 2, lastWeekday(y, 3, 0), 1),
    end: (y) => Date.UTC(y, 9, lastWeekday(y, 10, 0), 1),
  },
  'Australia/Sydney': {
    std: 600,
    dst: 660,
    // 1st Sunday of October, 02:00 AEST = 16:00 UTC on the Saturday before
    start: (y) => Date.UTC(y, 9, nthWeekday(y, 10, 0, 1), 2) - 10 * HOUR,
    // 1st Sunday of April, 03:00 AEDT = 16:00 UTC on the Saturday before
    end: (y) => Date.UTC(y, 3, nthWeekday(y, 4, 0, 1), 3) - 11 * HOUR,
  },
  'Asia/Tokyo': { fixed: 540 },
  'Europe/Istanbul': { fixed: 180 },
  UTC: { fixed: 0 },
};

/** UTC offset in minutes (east positive) of a zone at an instant. */
export function offsetMin(zone: ZoneId, utcMs: number): number {
  if (zone === 'device') return -new Date(utcMs).getTimezoneOffset();
  const r = RULES[zone];
  if ('fixed' in r) return r.fixed;
  const y = new Date(utcMs).getUTCFullYear();
  const s = r.start(y);
  const e = r.end(y);
  // Northern hemisphere: DST inside [start, end). Southern: outside [end, start).
  const inDst = s < e ? utcMs >= s && utcMs < e : utcMs >= s || utcMs < e;
  return inDst ? r.dst : r.std;
}

export function isDst(zone: ZoneId, utcMs: number): boolean {
  if (zone === 'device') {
    const y = new Date(utcMs).getFullYear();
    const jan = -new Date(y, 0, 1).getTimezoneOffset();
    const jul = -new Date(y, 6, 1).getTimezoneOffset();
    return jan !== jul && offsetMin(zone, utcMs) === Math.max(jan, jul);
  }
  const r = RULES[zone];
  if ('fixed' in r) return false;
  return offsetMin(zone, utcMs) === r.dst;
}

export type ZonedParts = { y: number; m: number; d: number; hh: number; mm: number; dow: number };

export function toZoned(zone: ZoneId, utcMs: number): ZonedParts {
  const t = new Date(utcMs + offsetMin(zone, utcMs) * MIN);
  return {
    y: t.getUTCFullYear(),
    m: t.getUTCMonth() + 1,
    d: t.getUTCDate(),
    hh: t.getUTCHours(),
    mm: t.getUTCMinutes(),
    dow: t.getUTCDay(),
  };
}

/**
 * Wall-clock time in a zone → UTC instant.
 * Non-existent local times (spring-forward gap) resolve forward by the gap;
 * ambiguous ones (fall-back overlap) resolve to the earlier (DST) instant.
 */
export function fromZoned(zone: ZoneId, y: number, m: number, d: number, hh = 0, mm = 0): number {
  if (zone === 'device') return new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
  const local = Date.UTC(y, m - 1, d, hh, mm);
  // Try both candidate offsets around the instant, prefer the earliest valid one.
  const candidates = new Set<number>();
  for (const probe of [local - 14 * HOUR, local, local + 14 * HOUR]) candidates.add(offsetMin(zone, probe));
  let best: number | null = null;
  for (const off of candidates) {
    const t = local - off * MIN;
    if (offsetMin(zone, t) === off && (best === null || t < best)) best = t;
  }
  if (best !== null) return best;
  // Gap: shift forward by the size of the gap (standard → daylight).
  const before = offsetMin(zone, local - 14 * HOUR);
  return local - before * MIN;
}

/** Calendar date (y,m,d) in zone plus n days. */
export function addDays(y: number, m: number, d: number, n: number): { y: number; m: number; d: number } {
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** UTC instant of 00:00 of the zone-local day containing utcMs. */
export function startOfDay(zone: ZoneId, utcMs: number): number {
  const p = toZoned(zone, utcMs);
  return fromZoned(zone, p.y, p.m, p.d, 0, 0);
}

/** Next transition instant after utcMs (or null for fixed zones), searching up to ~13 months. */
export function nextTransition(zone: Exclude<ZoneId, 'device'>, utcMs: number): number | null {
  const r = RULES[zone];
  if ('fixed' in r) return null;
  const y = new Date(utcMs).getUTCFullYear();
  const all = [y, y + 1].flatMap((yy) => [r.start(yy), r.end(yy)]).filter((t) => t > utcMs);
  return all.length ? Math.min(...all) : null;
}

export function parseHHMM(s: string): { hh: number; mm: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) throw new Error(`bad time "${s}"`);
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh > 23 || mm > 59) throw new Error(`bad time "${s}"`);
  return { hh, mm };
}

export function fmtHHMM(hh: number, mm: number, use24h = true): string {
  if (use24h) return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
}

export function fmtTime(zone: ZoneId, utcMs: number, use24h = true): string {
  const p = toZoned(zone, utcMs);
  return fmtHHMM(p.hh, p.mm, use24h);
}
