import { Platform } from 'react-native';
import { Bridge } from '../../modules/session-bridge';
import { buildPlan, buildSnapshot, es, eventName, KILLZONES, prune, SESSIONS, windowInstances, fmtTime, type PlanItem, type PlatformCaps, type Settings, type WidgetStrings, type WidgetTheme } from '../engine';
import { strings } from '../i18n';
import { THEMES } from '../ui/theme';
import { getState, setState, updateSettings } from './store';
import { syncCalendar } from './sync';

const HOUR = 3_600_000;

export type RefreshReason = 'launch' | 'foreground' | 'settings' | 'background' | 'manual' | 'mute';

async function caps() {
  const c = await Bridge.getCapabilities();
  setState({ caps: c });
  return c;
}

function platformCaps(c: Awaited<ReturnType<typeof caps>>): PlatformCaps {
  if (c.platform === 'ios') return { platform: 'ios', alarmKit: c.alarmKitAuthorized, maxNotifications: 64, maxAlarms: 100 };
  if (c.platform === 'android') return { platform: 'android', alarmKit: false, maxNotifications: 400, maxAlarms: 300 };
  // Browser: the in-page scheduler has no OS quota; the plan is rebuilt every 30 min while the tab is open.
  return { platform: 'web', alarmKit: false, maxNotifications: 500, maxAlarms: 500 };
}

let running: Promise<void> | null = null;
let again = false;

/** Recomputes everything and pushes it to the OS: alarms, widget snapshot, Live Activity. */
export function refresh(reason: RefreshReason): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await refreshOnce(reason);
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

async function refreshOnce(reason: RefreshReason, extra: PlanItem[] = []): Promise<void> {
  const c = await caps();
  if (reason !== 'settings' && reason !== 'mute') await syncCalendar(reason === 'manual');
  const { settings, calendar } = getState();
  const now = Date.now();
  const events = prune(calendar.events, now);

  // Expired mute → clear it so the UI stops showing "sessiz".
  if (settings.mutedUntil && settings.mutedUntil < now) updateSettings((s) => ({ ...s, mutedUntil: 0 }));

  const plan = [...buildPlan({ now, settings: getState().settings, events, caps: platformCaps(c) }), ...extra].sort((a, b) => a.at - b.at);
  try {
    const r = await Bridge.schedule(JSON.stringify(plan));
    setState({ lastPlan: { count: r.scheduled, backend: r.backend, at: now } });
  } catch (e) {
    setState({ lastPlan: { count: 0, backend: 'error', at: now, error: e instanceof Error ? e.message : String(e) } });
  }

  try {
    const st = getState().settings;
    Bridge.setItem('lang', st.language); // native strings (tile, channels, alarm screen) follow the app language
    Bridge.setWidgetSnapshot(JSON.stringify(buildSnapshot(now, st, events, 8, { theme: widgetTheme(st), str: strings(st.language).widget as WidgetStrings })));
  } catch {
    /* widget is best-effort */
  }

  if (Platform.OS === 'ios' && reason !== 'background') await updateLiveActivity(now);
}

/** Opaque blend of two #RRGGBB colors (native widgets parse plain 6-digit hex only). */
function mix(a: string, b: string, k: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function widgetTheme(s: Settings): WidgetTheme {
  const t = THEMES[s.theme] ?? THEMES.dark;
  // Widgets have no blur behind them – use the solid theme background, not the translucent card.
  return { bg: t.bg, text: t.text, sub: t.sub, accent: t.accent, rail: mix(t.bg, t.text, t.dark ? 0.12 : 0.1), now: t.now, dark: t.dark };
}

/** iOS: Live Activity for the next targeted killzone / high-impact news / session open within 8 h. */
async function updateLiveActivity(now: number): Promise<void> {
  const { settings: s, calendar, caps: c } = getState();
  if (!s.liveActivity || !c?.liveActivities) {
    await Bridge.endLiveActivities();
    return;
  }
  const to = now + 8 * HOUR;
  const wins = windowInstances(
    [...SESSIONS.filter((d) => s.alarms.sessionTargets.includes(d.id)), ...KILLZONES.filter((d) => s.alarms.killzoneTargets.includes(d.id))],
    now,
    to,
  );
  const E = es(s.language);
  type Cand = { t: number; title: string; subtitle: string; color: string; kind: string };
  const cands: Cand[] = [
    ...wins.filter((w) => w.start > now).map((w) => ({ t: w.start, title: w.def.label, subtitle: `${fmtTime(s.displayZone, w.start, s.use24h)} • ${w.def.kind === 'session' ? E.opens : 'Killzone'}`, color: w.def.color, kind: w.def.kind })),
    ...calendar.events
      .filter((e) => e.impact === 'high' && e.t > now && e.t < to)
      .map((e) => ({ t: e.t, title: `${e.ccy} ${eventName(e, s.language)}`, subtitle: `${fmtTime(s.displayZone, e.t, s.use24h)} • ${E.high}`, color: '#EF4444', kind: 'news' })),
  ].filter((x) => x.t >= s.mutedUntil);
  const next = cands.sort((a, b) => a.t - b.t)[0];
  if (!next) {
    await Bridge.endLiveActivities();
    return;
  }
  try {
    await Bridge.startLiveActivity({ title: next.title, subtitle: next.subtitle, target: next.t, color: next.color, kind: next.kind });
  } catch {
    /* user disabled Live Activities */
  }
}

export function endOfTodayLocal(now = Date.now()): number {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
}

export async function muteToday(): Promise<void> {
  const until = endOfTodayLocal();
  updateSettings((s) => ({ ...s, mutedUntil: until }));
  await Bridge.muteUntil(until);
  await refresh('mute');
}

export async function unmute(): Promise<void> {
  updateSettings((s) => ({ ...s, mutedUntil: 0 }));
  await Bridge.muteUntil(0);
  await refresh('mute');
}

/** Handles actions left by the Android QS tile ("muted:<ms>") or iOS Control ("mute-today"). */
export async function consumePendingAction(): Promise<boolean> {
  const a = Bridge.consumePendingAction();
  if (!a) return false;
  if (a === 'mute-today') {
    await muteToday();
    return true;
  }
  const m = /^muted:(\d+)$/.exec(a);
  if (m) {
    updateSettings((s) => ({ ...s, mutedUntil: Number(m[1]) }));
    await refresh('mute');
    return true;
  }
  return false;
}

/** Rings once in 10 seconds with the selected sound – verifies permissions & sound end-to-end. */
export async function testAlarm(): Promise<void> {
  const { settings } = getState();
  const at = Date.now() + 10_000;
  const item: PlanItem = { id: `test:${at}`, at, kind: 'alarm', category: 'test', title: settings.language === 'tr' ? 'Test alarmı' : 'Test alarm', body: settings.language === 'tr' ? 'Alarm ve ses çalışıyor' : 'Alarm and sound work', sound: settings.alarms.sound, target: at };
  await refreshOnce('settings', [item]);
}

