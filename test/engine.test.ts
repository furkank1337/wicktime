// Run with TZ=Europe/Istanbul (see package.json "test") so "device" = Türkiye.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SESSIONS,
  KILLZONES,
  windowInstances,
  usHolidays,
  ukHolidays,
  easter,
  closedSpans,
  isMarketOpen,
  nextWeeklyClose,
  dstNotices,
  findConflicts,
  buildPlan,
  buildSnapshot,
  DEFAULT_SETTINGS,
  normalizeSettings,
  coverageEnd,
  inQuietHours,
  mergeCalendar,
  parseCalendarFile,
  overlaps,
  type CalendarEvent,
  type Settings,
} from '../src/engine';

const iso = (t: number) => new Date(t).toISOString().slice(0, 16) + 'Z';
const U = (s: string) => Date.parse(s);
const ymd = (t: number, zone = 'America/New_York') => new Date(t).toLocaleDateString('en-CA', { timeZone: zone });

test('device zone is Istanbul for this run', () => {
  assert.equal(new Date(U('2027-01-13T00:00:00Z')).getTimezoneOffset(), -180);
});

test('session opens in winter (2027-01-13)', () => {
  const day = windowInstances(SESSIONS, U('2027-01-13T00:00:00Z'), U('2027-01-14T00:00:00Z'));
  const open = (id: string) => day.find((w) => w.def.id === id && w.start >= U('2027-01-12T18:00:00Z'))!;
  assert.equal(iso(open('london').start), '2027-01-13T08:00Z');
  assert.equal(iso(open('newyork').start), '2027-01-13T13:00Z');
  assert.equal(iso(open('tokyo').start), '2027-01-14T00:00Z'.replace('14T', '13T'));
  const syd = day.find((w) => w.def.id === 'sydney' && w.start >= U('2027-01-13T00:00:00Z'))!;
  assert.equal(iso(syd.start), '2027-01-13T20:00Z'); // 07:00 AEDT Thursday
});

test('March asymmetric DST window: NY moved, London not (2027-03-16)', () => {
  const d = windowInstances(SESSIONS, U('2027-03-16T00:00:00Z'), U('2027-03-17T00:00:00Z'));
  assert.equal(iso(d.find((w) => w.def.id === 'newyork')!.start), '2027-03-16T12:00Z');
  assert.equal(iso(d.find((w) => w.def.id === 'london')!.start), '2027-03-16T08:00Z');
  const ov = overlaps(d.filter((w) => w.def.kind === 'session'));
  const ldnNy = ov.find((o) => o.labels.join() === 'LDN,NY')!;
  assert.equal((ldnNy.end - ldnNy.start) / 3_600_000, 5); // 12:00–17:00 UTC
});

test('weekend: market closed Fri 17:00 NY → Sun 17:00 NY, sessions clipped', () => {
  const spans = closedSpans(U('2027-01-15T00:00:00Z'), U('2027-01-18T00:00:00Z'));
  assert.equal(spans.length, 1);
  assert.equal(iso(spans[0].start), '2027-01-15T22:00Z');
  assert.equal(iso(spans[0].end), '2027-01-17T22:00Z');
  assert.equal(isMarketOpen(U('2027-01-16T12:00:00Z')), false);
  assert.equal(isMarketOpen(U('2027-01-18T12:00:00Z')), true);
  const w = windowInstances(SESSIONS, U('2027-01-16T00:00:00Z'), U('2027-01-18T00:00:00Z'));
  // Monday Sydney (07:00 AEDT = Sun 20:00 UTC) starts after the open → intact; no Saturday instances
  assert.ok(w.every((x) => x.start >= spans[0].end || x.end <= spans[0].start));
  assert.equal(iso(nextWeeklyClose(U('2027-01-13T00:00:00Z'))), '2027-01-15T22:00Z');
});

test('Sunday Sydney open is clipped to the weekly open in July (AEST vs EDT)', () => {
  // Mon 07:00 AEST = Sun 21:00 UTC; weekly open Sun 17:00 EDT = 21:00 UTC → equal
  const w = windowInstances([SESSIONS[0]], U('2027-07-11T00:00:00Z'), U('2027-07-12T12:00:00Z'));
  assert.equal(iso(w[0].start), '2027-07-11T21:00Z');
});

test('Asia killzone: none on Friday evening, present Sunday evening', () => {
  const kz = KILLZONES.filter((k) => k.id === 'kz_asia');
  const w = windowInstances(kz, U('2027-01-15T00:00:00Z'), U('2027-01-19T00:00:00Z'));
  const days = w.map((x) => ymd(x.start));
  assert.ok(!days.includes('2027-01-15'), 'friday excluded');
  assert.ok(days.includes('2027-01-17'), 'sunday included');
});

test('Easter and holidays 2027', () => {
  assert.deepEqual(easter(2027), { m: 3, d: 28 });
  assert.deepEqual(easter(2026), { m: 4, d: 5 });
  const us = usHolidays(2027).filter((h) => h.kind === 'closed').map((h) => `${ymd(h.start)} ${h.name}`);
  assert.deepEqual(us, [
    '2027-01-01 New Year’s Day',
    '2027-01-18 Martin Luther King Jr. Day',
    '2027-02-15 Washington’s Birthday',
    '2027-03-26 Good Friday',
    '2027-05-31 Memorial Day',
    '2027-06-18 Juneteenth',
    '2027-07-05 Independence Day',
    '2027-09-06 Labor Day',
    '2027-11-25 Thanksgiving',
    '2027-12-24 Christmas',
  ]);
  const uk = ukHolidays(2027).map((h) => ymd(h.start, 'Europe/London'));
  assert.deepEqual(uk, ['2027-01-01', '2027-03-26', '2027-03-29', '2027-05-03', '2027-05-31', '2027-08-30', '2027-12-27', '2027-12-28']);
  // 2022: Jan 1 Saturday → NYSE has no observed day
  assert.ok(!usHolidays(2022).some((h) => h.id.startsWith('us-newyear')));
});

test('holiday dims the NY session on Thanksgiving', () => {
  const w = windowInstances(SESSIONS, U('2027-11-25T00:00:00Z'), U('2027-11-26T00:00:00Z'));
  assert.equal(w.find((x) => x.def.id === 'newyork')!.holiday, 'Thanksgiving');
  assert.equal(w.find((x) => x.def.id === 'london')!.holiday, undefined);
});

test('DST notices for spring 2027 mention the 3-week London–NY gap', () => {
  const n = dstNotices(U('2027-03-01T00:00:00Z'), U('2027-04-30T00:00:00Z'), 'device', true, 'tr');
  const ny = n.find((x) => x.zone === 'America/New_York')!;
  assert.equal(iso(ny.at), '2027-03-14T07:00Z');
  assert.match(ny.title, /ABD yaz saatine geçti/);
  assert.match(ny.body, /New York seansı artık senin saatinle 15:00'da açılıyor \(önce 16:00\)/);
  assert.match(ny.body, /London–NY farkı 14 gün boyunca 4 saat/);
  const ldn = n.find((x) => x.zone === 'Europe/London')!;
  assert.equal(iso(ldn.at), '2027-03-28T01:00Z');
  assert.match(ldn.body, /farkı yeniden 5 saat/);
  assert.ok(n.some((x) => x.zone === 'Australia/Sydney' && iso(x.at) === '2027-04-03T16:00Z'));
});

const ev = (id: string, t: string, name: string, impact: CalendarEvent['impact'] = 'high', ccy = 'USD'): CalendarEvent => ({ id, t: U(t), name, impact, ccy });

test('killzones: TFO windows in New York time (EST and EDT)', () => {
  const at = (id: string, from: string, to: string) => windowInstances(KILLZONES.filter((k) => k.id === id), U(from), U(to)).map((w) => `${iso(w.start)}/${iso(w.end)}`);
  assert.deepEqual(at('kz_nyam', '2027-01-13T00:00:00Z', '2027-01-14T00:00:00Z'), ['2027-01-13T14:30Z/2027-01-13T16:00Z']);
  assert.deepEqual(at('kz_nylunch', '2027-01-13T00:00:00Z', '2027-01-14T00:00:00Z'), ['2027-01-13T17:00Z/2027-01-13T18:00Z']);
  assert.deepEqual(at('kz_nypm', '2027-01-13T00:00:00Z', '2027-01-14T00:00:00Z'), ['2027-01-13T18:30Z/2027-01-13T21:00Z']);
  assert.deepEqual(at('kz_london', '2027-01-13T00:00:00Z', '2027-01-14T00:00:00Z'), ['2027-01-13T07:00Z/2027-01-13T10:00Z']);
  // summer (EDT): NY AM 09:30 = 13:30 UTC
  assert.deepEqual(at('kz_nyam', '2027-07-14T00:00:00Z', '2027-07-15T00:00:00Z'), ['2027-07-14T13:30Z/2027-07-14T15:00Z']);
  assert.ok(!KILLZONES.some((k) => k.id === 'kz_lclose'));
});

test('conflict: news inside NY AM killzone (09:30–11:00 NY), CPI 08:30 is before it', () => {
  const kz = windowInstances(KILLZONES.filter((k) => k.id === 'kz_nyam'), U('2027-01-13T00:00:00Z'), U('2027-01-14T00:00:00Z'));
  assert.equal(findConflicts(kz, [ev('cpi-2027-01-13', '2027-01-13T13:30:00Z', 'CPI')], 'device').length, 0);
  const c = findConflicts(kz, [ev('cpi-2027-01-13', '2027-01-13T15:00:00Z', 'CPI')], 'device', true, 'tr');
  assert.equal(c.length, 1);
  assert.equal(c[0].text, 'NY AM KZ içinde USD TÜFE (CPI) (18:00)');
  const en = findConflicts(kz, [ev('cpi-2027-01-13', '2027-01-13T15:00:00Z', 'CPI')], 'device');
  assert.equal(en[0].text, 'USD CPI inside NY AM KZ (18:00)');
});

test('settings: killzone set migrates to the TFO windows', () => {
  const old = normalizeSettings({ killzonesOn: ['kz_asia', 'kz_london', 'kz_nyam', 'kz_lclose', 'kz_nypm'], alarms: { killzoneTargets: ['kz_lclose', 'kz_nyam'] } });
  assert.deepEqual(old.killzonesOn, ['kz_asia', 'kz_london', 'kz_nyam', 'kz_nypm', 'kz_nylunch']);
  assert.deepEqual(old.alarms.killzoneTargets, ['kz_nyam']);
  assert.equal(old.kzRev, 2);
  // a user who later switches NY Lunch off keeps it off
  assert.ok(!normalizeSettings({ ...old, killzonesOn: ['kz_nyam'] }).killzonesOn.includes('kz_nylunch'));
  assert.ok(normalizeSettings({}).killzonesOn.includes('kz_nylunch'));
});

const caps = { platform: 'android' as const, alarmKit: false, maxNotifications: 1000, maxAlarms: 1000 };
const now = U('2027-01-13T05:00:00Z'); // Wed 08:00 Istanbul

test('plan: offsets, ids, quiet hours, conflicts in body, brief', () => {
  const s: Settings = normalizeSettings({ ...DEFAULT_SETTINGS, language: 'tr', quietHours: { enabled: true, start: '23:00', end: '07:00' } });
  const plan = buildPlan({ now, settings: s, events: [ev('cpi', '2027-01-13T13:30:00Z', 'CPI')], caps, horizonMs: 26 * 3_600_000 });
  const ids = plan.map((p) => p.id);
  // London opens 08:00 UTC = 11:00 TR → alarms 10:45, 10:55
  assert.ok(ids.includes(`session:london@${U('2027-01-13T08:00:00Z')}:15`));
  assert.ok(ids.includes(`session:london@${U('2027-01-13T08:00:00Z')}:5`));
  // NY AM KZ 09:30 EST = 14:30 UTC, -5; CPI 08:30 NY is before it, so no warning in the body
  const kz = plan.find((p) => p.id === `killzone:kz_nyam@${U('2027-01-13T14:30:00Z')}:5`)!;
  assert.ok(kz);
  assert.doesNotMatch(kz.body, /CPI/);
  // CPI -15/-5/-1
  for (const o of [15, 5, 1]) assert.ok(ids.includes(`news:cpi:${o}`));
  // London Open KZ 02:00 NY = 07:00 UTC = 10:00 TR → fine; Asia KZ alarm not targeted by default
  // quiet hours: nothing between 23:00–07:00 TR
  for (const p of plan) {
    if (p.category === 'brief' || p.category === 'stale') continue;
    assert.ok(!inQuietHours(p.at, s.quietHours), `${p.id} in quiet hours`);
  }
  // brief tomorrow 08:00 TR (Thu)
  const brief = plan.find((p) => p.category === 'brief')!;
  assert.equal(iso(brief.at), '2027-01-14T05:00Z');
  assert.equal(plan[plan.length - 1].id, 'stale');
  // Android live countdown 15 min before NY AM KZ
  assert.ok(plan.some((p) => p.kind === 'live' && p.at === U('2027-01-13T14:15:00Z')));
});

test('plan: same-minute alarms merge into one ring', () => {
  const s = normalizeSettings({ ...DEFAULT_SETTINGS, language: 'tr', alarms: { ...DEFAULT_SETTINGS.alarms, sessionTargets: ['london'], sessionOffsets: [5], killzoneTargets: ['sb_london'], killzoneOffsets: [5], news: 'off' }, killzonesOn: ['sb_london'] });
  const plan = buildPlan({ now, settings: s, events: [], caps, horizonMs: 86_400_000 });
  const merged = plan.find((p) => p.id.includes('session:london') && p.id.includes('sb_london'));
  assert.ok(merged, 'London open (08:00 GMT) and London Silver Bullet (03:00 NY) start together in winter');
  assert.match(merged!.title, /London 5 dk sonra • London Silver Bullet 5 dk sonra|London Silver Bullet 5 dk sonra • London 5 dk sonra/);
});

test('plan: mute today drops everything before mutedUntil', () => {
  const s = normalizeSettings({ ...DEFAULT_SETTINGS, mutedUntil: U('2027-01-13T21:00:00Z') });
  const plan = buildPlan({ now, settings: s, events: [], caps, horizonMs: 2 * 86_400_000 });
  assert.ok(plan.filter((p) => p.category !== 'brief' && p.category !== 'stale').every((p) => p.at >= s.mutedUntil));
});

test('plan: iOS without AlarmKit respects the 64 pending-notification limit', () => {
  const s = normalizeSettings({ ...DEFAULT_SETTINGS, alarms: { ...DEFAULT_SETTINGS.alarms, sessionTargets: ['sydney', 'tokyo', 'london', 'newyork'], sessionOffsets: [60, 30, 15, 5, 1, 0] }, quietHours: { enabled: false, start: '00:00', end: '00:00' } });
  const plan = buildPlan({ now, settings: s, events: [], caps: { platform: 'ios', alarmKit: false, maxNotifications: 64, maxAlarms: 200 }, horizonMs: 4 * 86_400_000 });
  assert.ok(plan.length <= 64, `got ${plan.length}`);
  assert.equal(plan[plan.length - 1].id, 'stale');
  assert.ok(plan[plan.length - 1].at > plan[plan.length - 2].at);
});

test('plan: weekend warning 60 min before Friday close', () => {
  const s = normalizeSettings({ ...DEFAULT_SETTINGS, quietHours: { enabled: false, start: '00:00', end: '00:00' } });
  const plan = buildPlan({ now, settings: s, events: [], caps, horizonMs: 4 * 86_400_000 });
  const w = plan.find((p) => p.category === 'weekend')!;
  assert.equal(iso(w.at), '2027-01-15T21:00Z');
  assert.match(w.title, /Weekly close in 1 h/);
  const tr = buildPlan({ now, settings: { ...s, language: 'tr' }, events: [], caps, horizonMs: 4 * 86_400_000 }).find((p) => p.category === 'weekend')!;
  assert.match(tr.title, /Haftalık kapanışa 1 saat sonra/);
});

test('calendar parse/merge/prune', () => {
  const evs = parseCalendarFile({ v: 1, generatedAt: '', events: [{ id: 'a', t: 1_800_000_000, ccy: 'USD', name: 'CPI', impact: 'high' }, { id: 'bad', t: 'x' }] });
  assert.equal(evs.length, 1);
  assert.equal(evs[0].t, 1_800_000_000_000);
  const n = 1_800_000_000_000;
  const prev: CalendarEvent[] = [ev('old', new Date(n - 2 * 86_400_000).toISOString(), 'Old'), ev('recent', new Date(n - 3_600_000).toISOString(), 'Recent'), ev('moved', new Date(n + 86_400_000).toISOString(), 'Moved')];
  const merged = mergeCalendar(prev, [ev('moved2', new Date(n + 2 * 86_400_000).toISOString(), 'Moved')], n);
  assert.deepEqual(merged.map((e) => e.id), ['recent', 'moved2']);
});

test('snapshot is compact and covers 8 days', () => {
  const snap = buildSnapshot(now, DEFAULT_SETTINGS, [ev('cpi', '2027-01-13T13:30:00Z', 'CPI')]);
  assert.ok(snap.windows.length > 40);
  assert.equal(snap.news.length, 1);
  assert.ok(snap.validUntil - snap.generatedAt >= 6 * 86_400);
  assert.ok(JSON.stringify(snap).length < 40_000, `${JSON.stringify(snap).length} bytes`);
});

test('defaults: English UI, dark theme; event names localized', () => {
  assert.equal(DEFAULT_SETTINGS.language, 'en');
  assert.equal(normalizeSettings({ language: 'xx', theme: 'neon' }).theme, 'dark');
  assert.equal(normalizeSettings({ language: 'xx' }).language, 'en');
  const p = buildPlan({ now, settings: DEFAULT_SETTINGS, events: [ev('nfp-2027-01-15', '2027-01-15T13:30:00Z', 'NFP (Tarım Dışı İstihdam)')], caps, horizonMs: 4 * 86_400_000 });
  assert.ok(p.some((x) => x.title === 'USD Non-Farm Payrolls in 15 min'));
  const brief = p.find((x) => x.category === 'brief')!;
  assert.equal(brief.title, 'Today');
  assert.match(brief.body, /No FOMC • Not a US holiday/);
});

test('calendar sync is opt-in and coverage end is the last high-impact event', () => {
  assert.equal(normalizeSettings({}).calendarSync, false);
  assert.equal(normalizeSettings({ calendarSync: 'yes' }).calendarSync, false);
  assert.equal(normalizeSettings({ calendarSync: true }).calendarSync, true);
  const ev = [
    { id: 'a', t: 1000, ccy: 'USD', name: 'x', impact: 'high' as const },
    { id: 'b', t: 5000, ccy: 'USD', name: 'y', impact: 'medium' as const },
    { id: 'c', t: 3000, ccy: 'USD', name: 'z', impact: 'high' as const },
  ];
  assert.equal(coverageEnd(ev), 3000);
});
