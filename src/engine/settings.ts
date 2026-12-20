import { DEFAULT_KILLZONES_ON, KILLZONES, SESSIONS } from './definitions';
import type { ZoneId } from './tz';
import type { Lang } from './i18n';

export type ThemeId = 'ict' | 'black' | 'dark' | 'red' | 'light';
export const THEME_IDS: ThemeId[] = ['ict', 'black', 'dark', 'red', 'light'];

export type NewsFilter = 'high' | 'high+medium' | 'off';

export type Settings = {
  v: 1;
  language: Lang;
  theme: ThemeId;
  displayZone: ZoneId; // 'device' | 'America/New_York' | 'UTC'
  use24h: boolean;
  sessionsOn: string[];
  killzonesOn: string[];
  alarms: {
    enabled: boolean;
    sound: string; // sound id (builtin or imported)
    sessionTargets: string[]; // session ids that ring
    sessionOffsets: number[]; // minutes before open (0 = at open)
    killzoneTargets: string[];
    killzoneOffsets: number[];
    news: NewsFilter;
    newsOffsets: number[];
  };
  weekendWarning: { enabled: boolean; minutes: number[] };
  quietHours: { enabled: boolean; start: string; end: string }; // device-local wall clock
  brief: { enabled: boolean; time: string }; // device-local wall clock
  dstNotice: boolean;
  conflictWarn: boolean;
  liveActivity: boolean;
  mutedUntil: number; // epoch ms; alarms before this are not scheduled
  /** Opt-in: download calendar updates from the internet. Off = fully offline (built-in calendar only). */
  calendarSync: boolean;
  onboarded: boolean;
  /** Killzone set revision: 2 = TFO windows (NY AM 09:30–11:00, NY Lunch added, London Close removed). */
  kzRev: number;
};

export const KZ_REV = 2;

export const OFFSET_CHOICES = [60, 30, 15, 5, 1, 0];

export const DEFAULT_SETTINGS: Settings = {
  v: 1,
  language: 'en',
  theme: 'dark',
  displayZone: 'device',
  use24h: true,
  sessionsOn: SESSIONS.map((s) => s.id),
  killzonesOn: DEFAULT_KILLZONES_ON,
  alarms: {
    enabled: true,
    sound: 'chime',
    sessionTargets: ['london', 'newyork'],
    sessionOffsets: [15, 5],
    killzoneTargets: ['kz_london', 'kz_nyam'],
    killzoneOffsets: [5],
    news: 'high',
    newsOffsets: [15, 5, 1],
  },
  weekendWarning: { enabled: true, minutes: [60] },
  quietHours: { enabled: true, start: '00:30', end: '07:00' },
  brief: { enabled: true, time: '08:00' },
  dstNotice: true,
  conflictWarn: true,
  liveActivity: true,
  mutedUntil: 0,
  calendarSync: false,
  onboarded: false,
  kzRev: KZ_REV,
};

/** Merge persisted (possibly older / partial) settings over defaults, dropping unknown ids. */
export function normalizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>;
  const s: Settings = {
    ...DEFAULT_SETTINGS,
    ...r,
    alarms: { ...DEFAULT_SETTINGS.alarms, ...(r.alarms ?? {}) },
    weekendWarning: { ...DEFAULT_SETTINGS.weekendWarning, ...(r.weekendWarning ?? {}) },
    quietHours: { ...DEFAULT_SETTINGS.quietHours, ...(r.quietHours ?? {}) },
    brief: { ...DEFAULT_SETTINGS.brief, ...(r.brief ?? {}) },
    v: 1,
  };
  const sIds = new Set(SESSIONS.map((x) => x.id));
  const kIds = new Set(KILLZONES.map((x) => x.id));
  s.sessionsOn = s.sessionsOn.filter((id) => sIds.has(id));
  // Older builds: the new NY Lunch window starts on, like it does for a fresh install.
  if ((typeof r.kzRev === 'number' ? r.kzRev : 1) < 2 && Array.isArray(r.killzonesOn) && !s.killzonesOn.includes('kz_nylunch')) s.killzonesOn = [...s.killzonesOn, 'kz_nylunch'];
  s.kzRev = KZ_REV;
  s.killzonesOn = s.killzonesOn.filter((id) => kIds.has(id));
  s.alarms.sessionTargets = s.alarms.sessionTargets.filter((id) => sIds.has(id));
  s.alarms.killzoneTargets = s.alarms.killzoneTargets.filter((id) => kIds.has(id));
  const okOff = (a: number[]) => Array.from(new Set(a.filter((n) => OFFSET_CHOICES.includes(n)))).sort((x, y) => y - x);
  s.alarms.sessionOffsets = okOff(s.alarms.sessionOffsets);
  s.alarms.killzoneOffsets = okOff(s.alarms.killzoneOffsets);
  s.alarms.newsOffsets = okOff(s.alarms.newsOffsets);
  if (s.language !== 'en' && s.language !== 'tr') s.language = 'en';
  if (!THEME_IDS.includes(s.theme)) s.theme = 'dark';
  // Consent is explicit: only a stored `true` counts (users upgrading from always-online builds start offline).
  s.calendarSync = r.calendarSync === true;
  return s;
}
