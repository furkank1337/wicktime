import { fmtTime, fromZoned, parseHHMM, startOfDay, toZoned, addDays, type ZoneId } from './tz';
import { KILLZONES, SESSIONS } from './definitions';
import { holidaysBetween } from './holidays';
import { closedSpans, windowInstances } from './timeline';
import { briefText, findConflicts, nextDayStart } from './insights';
import { dstFutureTitle, dstNotices } from './dst';
import { es, eventName, holidayName, type EngineStrings } from './i18n';
import type { Settings } from './settings';
import type { CalendarEvent, Holiday, WindowInstance } from './types';

const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

export type PlanKind = 'alarm' | 'notify' | 'live';
export type PlanCategory = 'session' | 'killzone' | 'news' | 'weekend' | 'brief' | 'dst' | 'stale' | 'test';

export type PlanItem = {
  id: string;
  at: number; // ms, fire time
  kind: PlanKind;
  category: PlanCategory;
  title: string;
  body: string;
  sound: string;
  target?: number; // ms, the moment being counted down to (live / alarm)
};

export type PlatformCaps = {
  platform: 'ios' | 'android' | 'web';
  alarmKit: boolean; // iOS 26+ AlarmKit authorized
  /** iOS keeps at most 64 pending UNNotificationRequests per app. */
  maxNotifications: number;
  maxAlarms: number;
};

export type PlanInput = {
  now: number;
  settings: Settings;
  events: CalendarEvent[];
  caps: PlatformCaps;
  horizonMs?: number;
};

function offsetLabel(min: number, s: EngineStrings): string {
  if (min === 0) return s.now;
  return min >= 60 ? s.inHours(min / 60) : s.inMin(min);
}

/** Is device-local wall time of t inside [start, end) (may wrap midnight)? */
export function inQuietHours(t: number, q: Settings['quietHours']): boolean {
  if (!q.enabled) return false;
  const p = toZoned('device', t);
  const cur = p.hh * 60 + p.mm;
  const a = parseHHMM(q.start);
  const b = parseHHMM(q.end);
  const x = a.hh * 60 + a.mm;
  const y = b.hh * 60 + b.mm;
  if (x === y) return false;
  return x < y ? cur >= x && cur < y : cur >= x || cur < y;
}

function windowAlarms(
  wins: WindowInstance[],
  targets: string[],
  offsets: number[],
  category: 'session' | 'killzone',
  st: Settings,
  conflictsByKey: Map<string, string[]>,
  zone: ZoneId,
  holidays: Holiday[],
): PlanItem[] {
  const s = es(st.language);
  const out: PlanItem[] = [];
  for (const w of wins) {
    if (!targets.includes(w.def.id)) continue;
    const hol = w.holiday ? holidays.find((h) => h.name === w.holiday) : undefined;
    for (const off of offsets) {
      const notes = [hol ? s.holidayNote(holidayName(hol, st.language)) : '', ...(conflictsByKey.get(w.key) ?? []).map((c) => c)].filter(Boolean);
      out.push({
        id: `${category}:${w.key}:${off}`,
        at: w.start - off * MIN,
        kind: 'alarm',
        category,
        title: off === 0 ? s.started(w.def.label) : `${w.def.label} ${offsetLabel(off, s)}`,
        body: [`${category === 'session' ? s.opens : s.starts} ${fmtTime(zone, w.start, st.use24h)}`, ...notes].join(' • '),
        sound: st.alarms.sound,
        target: w.start,
      });
    }
  }
  return out;
}

/** Builds the full set of things the OS must fire within the horizon. Pure & deterministic. */
export function buildPlan({ now, settings: st, events, caps, horizonMs }: PlanInput): PlanItem[] {
  const s = es(st.language);
  const lang = st.language;
  const horizon = horizonMs ?? (caps.platform === 'android' ? 7 * DAY : 4 * DAY);
  const from = now;
  const to = now + horizon;
  const zone = st.displayZone;
  const holidays = holidaysBetween(from - DAY, to + DAY);
  const sessions = windowInstances(SESSIONS.filter((d) => st.sessionsOn.includes(d.id)), from, to + 2 * HOUR, holidays);
  const kzs = windowInstances(KILLZONES.filter((d) => st.killzonesOn.includes(d.id)), from, to + 2 * HOUR, holidays);
  const newsFilter = st.alarms.news === 'off' ? [] : st.alarms.news === 'high' ? ['high'] : ['high', 'medium'];
  const news = events.filter((e) => e.t > from && e.t < to + 2 * HOUR);
  const conflicts = st.conflictWarn ? findConflicts([...sessions, ...kzs], news, zone, st.use24h, lang) : [];
  const conflictsByKey = new Map<string, string[]>();
  for (const c of conflicts) conflictsByKey.set(c.window.key, [...(conflictsByKey.get(c.window.key) ?? []), `${c.event.ccy} ${eventName(c.event, lang)} ${fmtTime(zone, c.event.t, st.use24h)}`]);

  let items: PlanItem[] = [];

  if (st.alarms.enabled) {
    items.push(...windowAlarms(sessions, st.alarms.sessionTargets, st.alarms.sessionOffsets, 'session', st, conflictsByKey, zone, holidays));
    items.push(...windowAlarms(kzs, st.alarms.killzoneTargets, st.alarms.killzoneOffsets, 'killzone', st, conflictsByKey, zone, holidays));
    for (const e of news) {
      if (!newsFilter.includes(e.impact)) continue;
      const name = `${e.ccy} ${eventName(e, lang)}`;
      for (const off of st.alarms.newsOffsets) {
        items.push({
          id: `news:${e.id}:${off}`,
          at: e.t - off * MIN,
          kind: 'alarm',
          category: 'news',
          title: off === 0 ? s.releasing(name) : `${name} ${offsetLabel(off, s)}`,
          body: `${fmtTime(zone, e.t, st.use24h)}${e.approx ? s.approx : ''} • ${e.impact === 'high' ? s.high : s.medium}`,
          sound: st.alarms.sound,
          target: e.t,
        });
      }
    }
  }

  if (st.weekendWarning.enabled) {
    for (const c of closedSpans(from, to + DAY)) {
      for (const m of st.weekendWarning.minutes) {
        items.push({
          id: `weekend:${c.start}:${m}`,
          at: c.start - m * MIN,
          kind: 'alarm',
          category: 'weekend',
          title: s.weeklyCloseIn(offsetLabel(m, s)),
          body: s.weeklyCloseBody(fmtTime(zone, c.start, st.use24h)),
          sound: st.alarms.sound,
          target: c.start,
        });
      }
    }
  }

  if (st.dstNotice) {
    for (const n of dstNotices(from - 3 * DAY, to + 3 * DAY, zone, st.use24h, lang)) {
      const tp = toZoned('device', n.at);
      const nine = fromZoned('device', tp.y, tp.m, tp.d, 9, 0);
      const at = n.at < nine ? nine : n.at + 5 * MIN;
      const pre = startOfDay('device', n.at) - 2 * DAY + 9 * HOUR;
      items.push({ id: `${n.id}:pre`, at: pre, kind: 'notify', category: 'dst', title: s.dstUpcoming, body: s.dstPre(dstFutureTitle(n, lang), n.body), sound: 'default' });
      items.push({ id: n.id, at, kind: 'notify', category: 'dst', title: n.title, body: n.body, sound: 'default' });
    }
  }

  // Quiet hours + mute apply to everything except the brief (which the user times explicitly).
  items = items.filter((i) => i.at > now && i.at < to && i.at >= st.mutedUntil && !inQuietHours(i.at, st.quietHours));

  if (st.brief.enabled) {
    const { hh, mm } = parseHHMM(st.brief.time);
    const today = toZoned('device', now);
    for (let i = 0; i <= Math.ceil(horizon / DAY); i++) {
      const d = addDays(today.y, today.m, today.d, i);
      const dow = new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay();
      if (dow === 0 || dow === 6) continue;
      const at = fromZoned('device', d.y, d.m, d.d, hh, mm);
      if (at <= now || at >= to) continue;
      const dayStart = fromZoned('device', d.y, d.m, d.d, 0, 0);
      const b = briefText(dayStart, [...sessions], events, holidays, conflicts, 'device', st.use24h, lang);
      items.push({ id: `brief:${d.y}-${d.m}-${d.d}`, at, kind: 'notify', category: 'brief', title: b.title, body: b.body, sound: 'default' });
    }
  }

  items = mergeSameMinute(items);

  // Live countdown triggers (Android ongoing notification; iOS uses Live Activities from the app).
  if (st.liveActivity && caps.platform === 'android') {
    const liveTargets: { key: string; at: number; label: string }[] = [
      ...kzs.filter((w) => st.alarms.killzoneTargets.includes(w.def.id)).map((w) => ({ key: w.key, at: w.start, label: w.def.label })),
      ...news.filter((e) => e.impact === 'high').map((e) => ({ key: e.id, at: e.t, label: `${e.ccy} ${eventName(e, lang)}` })),
    ];
    for (const lt of liveTargets) {
      const at = lt.at - 15 * MIN;
      if (at <= now || at >= to || at < st.mutedUntil) continue;
      items.push({ id: `live:${lt.key}`, at, kind: 'live', category: 'killzone', title: lt.label, body: '', sound: 'none', target: lt.at });
    }
  }

  items.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  return applyCaps(items, caps, now, s);
}

function mergeSameMinute(items: PlanItem[]): PlanItem[] {
  const alarms = new Map<number, PlanItem[]>();
  const rest: PlanItem[] = [];
  for (const i of items) {
    if (i.kind !== 'alarm') {
      rest.push(i);
      continue;
    }
    const k = Math.floor(i.at / MIN);
    alarms.set(k, [...(alarms.get(k) ?? []), i]);
  }
  for (const group of alarms.values()) {
    if (group.length === 1) {
      rest.push(group[0]);
      continue;
    }
    group.sort((a, b) => a.id.localeCompare(b.id));
    rest.push({
      ...group[0],
      id: group.map((g) => g.id).join('+'),
      title: group.map((g) => g.title).join(' • '),
      body: group.map((g) => g.body).join(' | '),
      target: Math.min(...group.map((g) => g.target ?? g.at)),
    });
  }
  return rest;
}

function applyCaps(items: PlanItem[], caps: PlatformCaps, now: number, s: EngineStrings): PlanItem[] {
  const usesNotification = (i: PlanItem) => i.kind === 'notify' || (i.kind === 'alarm' && !(caps.platform === 'ios' && caps.alarmKit));
  const out: PlanItem[] = [];
  let notif = 0;
  let alarms = 0;
  let cutAt: number | null = null;
  for (const i of items) {
    if (usesNotification(i)) {
      if (notif >= caps.maxNotifications - 1) {
        cutAt = cutAt ?? i.at;
        continue;
      }
      notif++;
    } else if (i.kind === 'alarm') {
      if (alarms >= caps.maxAlarms - 1) {
        cutAt = cutAt ?? i.at;
        continue;
      }
      alarms++;
    }
    out.push(i);
  }
  const lastAt = out.length ? out[out.length - 1].at : now;
  const staleAt = cutAt !== null ? Math.min(cutAt - MIN, lastAt + MIN) : lastAt + HOUR;
  if (staleAt > now) {
    out.push({ id: 'stale', at: Math.max(staleAt, now + MIN), kind: 'notify', category: 'stale', title: s.staleTitle, body: s.staleBody, sound: 'default' });
  }
  return out;
}

export { nextDayStart };
