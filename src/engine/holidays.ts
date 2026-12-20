import { fromZoned, nthWeekday, lastWeekday, addDays } from './tz';
import type { Holiday } from './types';

/** Gregorian Easter Sunday (Anonymous / Meeus algorithm). */
export function easter(y: number): { m: number; d: number } {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { m: month, d: day };
}

const dow = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();

type YMD = { y: number; m: number; d: number };

/** US federal-style observance: Sat → Fri, Sun → Mon. */
function usObserved(y: number, m: number, d: number): YMD {
  const w = dow(y, m, d);
  if (w === 6) return addDays(y, m, d, -1);
  if (w === 0) return addDays(y, m, d, 1);
  return { y, m, d };
}

/** UK substitute day: a weekend holiday moves to the next free weekday. */
function ukSubstitute(y: number, m: number, d: number, taken: YMD[]): YMD {
  let cur = { y, m, d };
  const isTaken = (x: YMD) => taken.some((t) => t.y === x.y && t.m === x.m && t.d === x.d);
  while (dow(cur.y, cur.m, cur.d) === 0 || dow(cur.y, cur.m, cur.d) === 6 || isTaken(cur)) cur = addDays(cur.y, cur.m, cur.d, 1);
  return cur;
}

function nyDay(id: string, name: string, ymd: YMD, kind: Holiday['kind'] = 'closed'): Holiday {
  const start = fromZoned('America/New_York', ymd.y, ymd.m, ymd.d, 0, 0);
  const n = addDays(ymd.y, ymd.m, ymd.d, 1);
  const end = fromZoned('America/New_York', n.y, n.m, n.d, 0, 0);
  if (kind === 'early-close') {
    // NYSE early close 13:00 ET → mark the afternoon only.
    return { id, market: 'US', name, start: fromZoned('America/New_York', ymd.y, ymd.m, ymd.d, 13, 0), end, kind };
  }
  return { id, market: 'US', name, start, end, kind };
}

function ldnDay(id: string, name: string, ymd: YMD): Holiday {
  const start = fromZoned('Europe/London', ymd.y, ymd.m, ymd.d, 0, 0);
  const n = addDays(ymd.y, ymd.m, ymd.d, 1);
  return { id, market: 'UK', name, start, end: fromZoned('Europe/London', n.y, n.m, n.d, 0, 0), kind: 'closed' };
}

/** NYSE full closures + early closes for a year (rule-based; ad-hoc closures are not predictable). */
export function usHolidays(y: number): Holiday[] {
  const out: Holiday[] = [];
  const e = easter(y);
  const goodFriday = addDays(y, e.m, e.d, -2);
  // New Year: NYSE does not observe on the prior Friday when Jan 1 is a Saturday.
  if (dow(y, 1, 1) !== 6) out.push(nyDay(`us-newyear-${y}`, 'New Year’s Day', usObserved(y, 1, 1)));
  out.push(nyDay(`us-mlk-${y}`, 'Martin Luther King Jr. Day', { y, m: 1, d: nthWeekday(y, 1, 1, 3) }));
  out.push(nyDay(`us-presidents-${y}`, 'Washington’s Birthday', { y, m: 2, d: nthWeekday(y, 2, 1, 3) }));
  out.push(nyDay(`us-goodfriday-${y}`, 'Good Friday', goodFriday));
  out.push(nyDay(`us-memorial-${y}`, 'Memorial Day', { y, m: 5, d: lastWeekday(y, 5, 1) }));
  out.push(nyDay(`us-juneteenth-${y}`, 'Juneteenth', usObserved(y, 6, 19)));
  const july4 = usObserved(y, 7, 4);
  out.push(nyDay(`us-july4-${y}`, 'Independence Day', july4));
  out.push(nyDay(`us-labor-${y}`, 'Labor Day', { y, m: 9, d: nthWeekday(y, 9, 1, 1) }));
  const thanks = { y, m: 11, d: nthWeekday(y, 11, 4, 4) };
  out.push(nyDay(`us-thanksgiving-${y}`, 'Thanksgiving', thanks));
  out.push(nyDay(`us-christmas-${y}`, 'Christmas', usObserved(y, 12, 25)));
  // Early closes (13:00 ET)
  if (dow(y, 7, 3) >= 1 && dow(y, 7, 3) <= 4 && july4.d === 4) out.push(nyDay(`us-early-july3-${y}`, 'Independence Day', { y, m: 7, d: 3 }, 'early-close'));
  out.push(nyDay(`us-early-blackfriday-${y}`, 'Black Friday', addDays(thanks.y, thanks.m, thanks.d, 1), 'early-close'));
  if (dow(y, 12, 24) >= 1 && dow(y, 12, 24) <= 4) out.push(nyDay(`us-early-xmaseve-${y}`, 'Christmas Eve', { y, m: 12, d: 24 }, 'early-close'));
  return out;
}

/** England & Wales bank holidays (rule-based). */
export function ukHolidays(y: number): Holiday[] {
  const e = easter(y);
  const taken: YMD[] = [];
  const push = (id: string, name: string, ymd: YMD) => {
    taken.push(ymd);
    return ldnDay(`${id}-${y}`, name, ymd);
  };
  const out: Holiday[] = [];
  out.push(push('uk-newyear', 'New Year’s Day', ukSubstitute(y, 1, 1, taken)));
  out.push(push('uk-goodfriday', 'Good Friday', addDays(y, e.m, e.d, -2)));
  out.push(push('uk-eastermonday', 'Easter Monday', addDays(y, e.m, e.d, 1)));
  out.push(push('uk-earlymay', 'Early May Bank Holiday', { y, m: 5, d: nthWeekday(y, 5, 1, 1) }));
  out.push(push('uk-spring', 'Spring Bank Holiday', { y, m: 5, d: lastWeekday(y, 5, 1) }));
  out.push(push('uk-summer', 'Summer Bank Holiday', { y, m: 8, d: lastWeekday(y, 8, 1) }));
  out.push(push('uk-christmas', 'Christmas Day', ukSubstitute(y, 12, 25, taken)));
  out.push(push('uk-boxing', 'Boxing Day', ukSubstitute(y, 12, 26, taken)));
  return out;
}

/** Thin-liquidity window around Christmas / New Year (Dec 24 00:00 → Jan 2 00:00 NY). */
export function lowLiquidity(y: number): Holiday[] {
  return [
    {
      id: `xmas-ny-${y}`,
      market: 'GLOBAL',
      name: 'Christmas – New Year thin liquidity',
      start: fromZoned('America/New_York', y, 12, 24, 0, 0),
      end: fromZoned('America/New_York', y + 1, 1, 2, 0, 0),
      kind: 'low-liquidity',
    },
  ];
}

export function holidaysBetween(from: number, to: number): Holiday[] {
  const y0 = new Date(from).getUTCFullYear() - 1;
  const y1 = new Date(to).getUTCFullYear() + 1;
  const all: Holiday[] = [];
  for (let y = y0; y <= y1; y++) all.push(...usHolidays(y), ...ukHolidays(y), ...lowLiquidity(y));
  return all.filter((h) => h.end > from && h.start < to).sort((a, b) => a.start - b.start);
}
