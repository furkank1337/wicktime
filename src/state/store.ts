import { useSyncExternalStore } from 'react';
import { Bridge, type Capabilities, type SoundInfo } from '../../modules/session-bridge';
import { coverageEnd, normalizeSettings, parseCalendarFile, prune, type CalendarCache, type Settings } from '../engine';
import seed from '../data/calendar.seed.json';

export type AppState = {
  ready: boolean;
  settings: Settings;
  calendar: CalendarCache;
  caps: Capabilities | null;
  sounds: SoundInfo[];
  lastPlan: { count: number; backend: string; at: number; error?: string } | null;
  sync: { running: boolean; error?: string };
};

const K_SETTINGS = 'settings';
const K_CALENDAR = 'calendar';

/** When the built-in calendar was generated (ms). */
export const BUNDLED_AT = Date.parse((seed as { generatedAt: string }).generatedAt) || 0;
/** Built-in calendar coverage (ms) – the app is fully usable offline until this date. */
export const BUNDLED_UNTIL = coverageEnd(parseCalendarFile(seed));

function seedCache(): CalendarCache {
  return { lastSync: 0, lastAttempt: 0, source: 'seed', events: prune(parseCalendarFile(seed), Date.now()) };
}

let state: AppState = {
  ready: false,
  settings: normalizeSettings(null),
  calendar: seedCache(),
  caps: null,
  sounds: [],
  lastPlan: null,
  sync: { running: false },
};

const listeners = new Set<() => void>();

export function getState(): AppState {
  return state;
}

export function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)): void {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  if ('settings' in p) Bridge.setItem(K_SETTINGS, JSON.stringify(state.settings));
  if ('calendar' in p) Bridge.setItem(K_CALENDAR, JSON.stringify(state.calendar));
  listeners.forEach((l) => l());
}

export function updateSettings(fn: (s: Settings) => Settings): void {
  setState((st) => ({ settings: normalizeSettings(fn(st.settings)) }));
}

export function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state), () => sel(state));
}

/** Loads persisted settings + calendar. Safe to call repeatedly (foreground + background task). */
export function hydrate(): void {
  let settings = state.settings;
  let calendar = state.calendar;
  try {
    const raw = Bridge.getItem(K_SETTINGS);
    if (raw) settings = normalizeSettings(JSON.parse(raw));
  } catch {
    /* keep defaults */
  }
  try {
    const raw = Bridge.getItem(K_CALENDAR);
    if (raw) {
      const c = JSON.parse(raw) as CalendarCache;
      if (Array.isArray(c.events)) {
        // Keep a downloaded calendar only while it is newer than the one shipped in this app version.
        const keepRemote = c.source === 'remote' && c.lastSync > BUNDLED_AT;
        calendar = keepRemote ? { ...c, events: prune(c.events, Date.now()) } : { ...seedCache(), lastAttempt: c.lastAttempt ?? 0 };
      }
    }
  } catch {
    /* keep seed */
  }
  state = { ...state, settings, calendar, ready: true };
  listeners.forEach((l) => l());
}
