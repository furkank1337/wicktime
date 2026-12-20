import type { WindowDef } from './types';

/**
 * Forex sessions, each anchored in its own city's wall clock so DST moves them
 * exactly like the real market does.
 */
export const SESSIONS: WindowDef[] = [
  { id: 'sydney', kind: 'session', label: 'Sydney', short: 'SYD', zone: 'Australia/Sydney', start: '07:00', end: '16:00', color: '#A78BFA' },
  { id: 'tokyo', kind: 'session', label: 'Tokyo', short: 'TYO', zone: 'Asia/Tokyo', start: '09:00', end: '18:00', color: '#F472B6' },
  { id: 'london', kind: 'session', label: 'London', short: 'LDN', zone: 'Europe/London', start: '08:00', end: '17:00', color: '#60A5FA' },
  { id: 'newyork', kind: 'session', label: 'New York', short: 'NY', zone: 'America/New_York', start: '08:00', end: '17:00', color: '#34D399' },
];

/** ICT killzones – New York time, same windows as the "ICT Killzones & Pivots [TFO]" TradingView indicator. */
export const KILLZONES: WindowDef[] = [
  { id: 'kz_asia', kind: 'killzone', label: 'Asia KZ', short: 'ASIA', zone: 'America/New_York', start: '20:00', end: '00:00', color: '#F59E0B' },
  { id: 'kz_london', kind: 'killzone', label: 'London Open KZ', short: 'LO', zone: 'America/New_York', start: '02:00', end: '05:00', color: '#F59E0B' },
  { id: 'kz_nyam', kind: 'killzone', label: 'NY AM KZ', short: 'NYAM', zone: 'America/New_York', start: '09:30', end: '11:00', color: '#F59E0B' },
  { id: 'kz_nylunch', kind: 'killzone', label: 'NY Lunch', short: 'NYL', zone: 'America/New_York', start: '12:00', end: '13:00', color: '#F59E0B' },
  { id: 'kz_nypm', kind: 'killzone', label: 'NY PM KZ', short: 'NYPM', zone: 'America/New_York', start: '13:30', end: '16:00', color: '#F59E0B' },
  { id: 'sb_london', kind: 'killzone', label: 'London Silver Bullet', short: 'SB1', zone: 'America/New_York', start: '03:00', end: '04:00', color: '#FB923C' },
  { id: 'sb_am', kind: 'killzone', label: 'AM Silver Bullet', short: 'SB2', zone: 'America/New_York', start: '10:00', end: '11:00', color: '#FB923C' },
  { id: 'sb_pm', kind: 'killzone', label: 'PM Silver Bullet', short: 'SB3', zone: 'America/New_York', start: '14:00', end: '15:00', color: '#FB923C' },
];

export const DEFAULT_KILLZONES_ON = ['kz_asia', 'kz_london', 'kz_nyam', 'kz_nylunch', 'kz_nypm'];

/** Forex week: opens Sunday 17:00 New York, closes Friday 17:00 New York. */
export const FX_WEEK = { zone: 'America/New_York' as const, openDow: 0, closeDow: 5, time: '17:00' };

export const ALL_WINDOWS: WindowDef[] = [...SESSIONS, ...KILLZONES];

export function windowById(id: string): WindowDef | undefined {
  return ALL_WINDOWS.find((w) => w.id === id);
}
