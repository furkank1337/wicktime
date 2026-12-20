/**
 * Where the GitHub Actions pipeline publishes calendar.json (GitHub Pages).
 * Replace with your own: https://<github-user>.github.io/<repo>/calendar.json
 * While it contains "YOUR_", the app runs on the bundled seed calendar only.
 */
export const CALENDAR_URL = 'https://furkank1337.github.io/seans-calendar/calendar.json';

export const SYNC_MIN_INTERVAL_MS = 6 * 3_600_000;
export const BACKGROUND_TASK = 'seans-refresh';

export const APP_NAME = 'Wicktime';
export const APP_VERSION = '1.5.0'; // must equal app.json "version" (checked by test/config.test.ts)
export const PUBLISHER = 'Trader Post';
export const CONTACT_EMAIL = 'turkishtraders1337@gmail.com';
export const RELEASES_URL = 'https://github.com/furkank1337/wicktime/releases/latest';
