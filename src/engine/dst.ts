import { fmtTime, isDst, nextTransition, offsetMin, type ZoneId } from './tz';
import { SESSIONS } from './definitions';
import { windowInstances } from './timeline';
import { es, type Lang } from './i18n';
import type { DstNotice } from './types';

const DAY = 86_400_000;
type Tz = Exclude<ZoneId, 'device'>;

const ZONE_SESSION: Record<string, string> = {
  'America/New_York': 'newyork',
  'Europe/London': 'london',
  'Australia/Sydney': 'sydney',
};

function gapLondonNy(t: number): number {
  return (offsetMin('Europe/London', t) - offsetMin('America/New_York', t)) / 60;
}

function sessionOpenNear(sessionId: string, t: number): number | undefined {
  const def = SESSIONS.find((s) => s.id === sessionId)!;
  const inst = windowInstances([def], t - 4 * DAY, t + 4 * DAY);
  return inst.map((w) => w.start).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0];
}

export type DstNoticeFull = DstNotice & { toSummer: boolean; country: string };

/** DST transitions of NY, London and Sydney in [from, to) as user-facing notices. */
export function dstNotices(from: number, to: number, displayZone: ZoneId, use24h = true, lang: Lang = 'en'): DstNoticeFull[] {
  const s = es(lang);
  const out: DstNoticeFull[] = [];
  for (const zone of Object.keys(ZONE_SESSION) as Tz[]) {
    let t = from - 1;
    for (let guard = 0; guard < 6; guard++) {
      const tr = nextTransition(zone, t);
      if (tr === null || tr >= to) break;
      t = tr;
      const sessionId = ZONE_SESSION[zone];
      const country = s.country[zone];
      const toSummer = isDst(zone, tr + 1000);
      const before = sessionOpenNear(sessionId, tr - 3 * DAY);
      const after = sessionOpenNear(sessionId, tr + 3 * DAY);
      const label = SESSIONS.find((x) => x.id === sessionId)!.label;
      const lines: string[] = [];
      if (before && after) {
        const b = fmtTime(displayZone, before, use24h);
        const a = fmtTime(displayZone, after, use24h);
        lines.push(b === a ? s.sameLocal(label, a) : s.movedLocal(label, a, b));
      }
      if (zone !== 'Australia/Sydney') {
        const g = gapLondonNy(tr + 1000);
        const other: Tz = zone === 'America/New_York' ? 'Europe/London' : 'America/New_York';
        const otherTr = nextTransition(other, tr);
        if (g !== 5 && otherTr) lines.push(s.gapFor(Math.round((otherTr - tr) / DAY), g));
        else lines.push(s.gapBack(g));
      }
      out.push({
        id: `dst:${zone}:${tr}`,
        at: tr,
        zone,
        toSummer,
        country,
        title: toSummer ? s.toSummer(country) : s.toWinter(country),
        body: lines.join(' '),
      });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Future-tense title for a notice that has not happened yet. */
export function dstFutureTitle(n: DstNoticeFull, lang: Lang = 'en'): string {
  const s = es(lang);
  return n.toSummer ? s.toSummerFuture(n.country) : s.toWinterFuture(n.country);
}
