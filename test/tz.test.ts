import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ZONES, offsetMin, fromZoned, toZoned, nextTransition, type ZoneId } from '../src/engine/tz';

const HOUR = 3_600_000;

function intlOffset(zone: string, t: number): number {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  const p = Object.fromEntries(f.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return Math.round((asUtc - Math.floor(t / 60000) * 60000) / 60000);
}

test('offsets match ICU hourly 2024-2032 for every zone', () => {
  const from = Date.UTC(2024, 0, 1);
  const to = Date.UTC(2033, 0, 1);
  for (const z of ZONES) {
    let mismatches = 0;
    for (let t = from; t < to; t += HOUR) {
      if (offsetMin(z, t) !== intlOffset(z, t)) mismatches++;
    }
    assert.equal(mismatches, 0, `${z}: ${mismatches} hourly mismatches`);
  }
});

test('offsets match ICU at exact transition minutes (±1 min)', () => {
  for (const z of ZONES) {
    let t = Date.UTC(2025, 0, 1);
    for (let i = 0; i < 16; i++) {
      const tr = nextTransition(z as Exclude<ZoneId, 'device'>, t);
      if (tr === null) break;
      for (const d of [-60_000, 0, 60_000]) assert.equal(offsetMin(z, tr + d), intlOffset(z, tr + d), `${z} @ ${new Date(tr + d).toISOString()}`);
      t = tr + 1;
    }
  }
});

test('fromZoned/toZoned round-trip every hour (non-gap local times)', () => {
  for (const z of ZONES) {
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2028, 0, 1); t += HOUR) {
      const p = toZoned(z, t);
      const back = fromZoned(z, p.y, p.m, p.d, p.hh, p.mm);
      // Ambiguous hour resolves to the earlier instant, which is t or t - 1h.
      assert.ok(back === t || back === t - HOUR, `${z} ${new Date(t).toISOString()} -> ${new Date(back).toISOString()}`);
    }
  }
});

test('spring-forward gap resolves forward, fall-back resolves to DST instant', () => {
  // 2027-03-14 02:30 New York does not exist → 03:30 EDT = 07:30 UTC
  assert.equal(new Date(fromZoned('America/New_York', 2027, 3, 14, 2, 30)).toISOString(), '2027-03-14T07:30:00.000Z');
  // 2027-11-07 01:30 New York happens twice → first (EDT) = 05:30 UTC
  assert.equal(new Date(fromZoned('America/New_York', 2027, 11, 7, 1, 30)).toISOString(), '2027-11-07T05:30:00.000Z');
  // London 2027-03-28 01:30 does not exist → 02:30 BST = 01:30 UTC
  assert.equal(new Date(fromZoned('Europe/London', 2027, 3, 28, 1, 30)).toISOString(), '2027-03-28T01:30:00.000Z');
  // Sydney 2027-10-03 02:30 does not exist → 03:30 AEDT = 16:30 UTC prev day
  assert.equal(new Date(fromZoned('Australia/Sydney', 2027, 10, 3, 2, 30)).toISOString(), '2027-10-02T16:30:00.000Z');
});
