import { toZoned } from '../engine';
import type { Strings } from '../i18n';
import { refresh } from '../state/orchestrator';
import { BUNDLED_UNTIL, updateSettings } from '../state/store';
import { showDialog } from './dialog';

/** "16 Dec 2027" style date in the device zone. */
export function fmtDay(ts: number, T: Strings): string {
  const z = toZoned('device', ts);
  return T.fullDate(z.d, T.months[z.m - 1], z.y);
}

/**
 * Turning on calendar downloads always goes through this consent dialog: it says what leaves the
 * device (IP + basic device info), to whom (GitHub, possibly USA) and how often. Only "Allow" enables it.
 */
export function askCalendarSync(T: Strings): void {
  showDialog(T.sync.alertTitle, T.sync.alertBody(fmtDay(BUNDLED_UNTIL, T)), [
    { text: T.sync.notNow, style: 'cancel' },
    {
      text: T.sync.allow,
      onPress: () => {
        updateSettings((s) => ({ ...s, calendarSync: true }));
        refresh('manual');
      },
    },
  ]);
}

export function disableCalendarSync(): void {
  updateSettings((s) => ({ ...s, calendarSync: false }));
}
