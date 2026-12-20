import type { CalendarEvent, Holiday } from './types';

export type Lang = 'en' | 'tr';
export const LANGS: Lang[] = ['en', 'tr'];

/** Strings produced by the engine (alarm titles, brief, DST notices, conflicts). UI strings live in src/i18n. */
const S = {
  en: {
    now: 'now',
    inHours: (h: number) => `in ${h} h`,
    inMin: (m: number) => `in ${m} min`,
    started: (l: string) => `${l} started`,
    opens: 'Opens',
    starts: 'Starts',
    holidayNote: (n: string) => `Holiday: ${n} (thin liquidity)`,
    releasing: (n: string) => `${n} is out now`,
    approx: ' (approx.)',
    high: 'High impact',
    medium: 'Medium impact',
    weeklyCloseIn: (x: string) => `Weekly close ${x}`,
    weeklyCloseBody: (t: string) => `Market closes at ${t} • Check / close positions`,
    dstUpcoming: 'Clock change ahead',
    dstPre: (title: string, body: string) => `${title} in 2 days. ${body}`,
    staleTitle: 'Alarms need a refresh',
    staleBody: 'Open the app once so the next session and news alarms can be scheduled.',
    briefTitle: 'Today',
    noNews: 'No major news',
    noFomc: 'No FOMC',
    usHol: (n: string) => `US: ${n}`,
    noUsHol: 'Not a US holiday',
    ukHol: (n: string) => `UK: ${n}`,
    conflicts: (n: number) => `${n} conflict${n === 1 ? '' : 's'}`,
    inKz: (w: string, e: string, t: string) => `${e} inside ${w} (${t})`,
    nearOpen: (w: string, e: string, t: string) => `${e} near ${w} open (${t})`,
    country: { 'America/New_York': 'US', 'Europe/London': 'UK', 'Australia/Sydney': 'Australia' } as Record<string, string>,
    toSummer: (c: string) => `${c} switched to daylight saving time`,
    toWinter: (c: string) => `${c} switched back to standard time`,
    toSummerFuture: (c: string) => `${c} switches to daylight saving time`,
    toWinterFuture: (c: string) => `${c} switches back to standard time`,
    sameLocal: (s: string, t: string) => `${s} still opens at ${t} your time.`,
    movedLocal: (s: string, a: string, b: string) => `${s} now opens at ${a} your time (was ${b}).`,
    gapFor: (d: number, g: number) => `London–NY gap is ${g} h for ${d} days (normally 5).`,
    gapBack: (g: number) => `London–NY gap is back to ${g} h.`,
    earlyClose: 'early close',
    lowLiq: 'Christmas – New Year thin liquidity',
  },
  tr: {
    now: 'şimdi',
    inHours: (h: number) => `${h} saat sonra`,
    inMin: (m: number) => `${m} dk sonra`,
    started: (l: string) => `${l} başladı`,
    opens: 'Açılış',
    starts: 'Başlangıç',
    holidayNote: (n: string) => `Tatil: ${n} (düşük likidite)`,
    releasing: (n: string) => `${n} açıklanıyor`,
    approx: ' (yaklaşık)',
    high: 'Yüksek etki',
    medium: 'Orta etki',
    weeklyCloseIn: (x: string) => `Haftalık kapanışa ${x}`,
    weeklyCloseBody: (t: string) => `Piyasa ${t}'da kapanıyor • Pozisyonları kontrol et / kapat`,
    dstUpcoming: 'Yaklaşan saat değişimi',
    dstPre: (title: string, body: string) => `${title} (2 gün sonra). ${body}`,
    staleTitle: 'Alarmlar yenilenmeli',
    staleBody: 'Sonraki seans ve haber alarmlarının kurulması için uygulamayı bir kez aç.',
    briefTitle: 'Bugün',
    noNews: 'Önemli haber yok',
    noFomc: 'FOMC yok',
    usHol: (n: string) => `ABD: ${n}`,
    noUsHol: 'ABD tatili değil',
    ukHol: (n: string) => `UK: ${n}`,
    conflicts: (n: number) => `${n} çakışma`,
    inKz: (w: string, e: string, t: string) => `${w} içinde ${e} (${t})`,
    nearOpen: (w: string, e: string, t: string) => `${w} açılışına yakın ${e} (${t})`,
    country: { 'America/New_York': 'ABD', 'Europe/London': 'İngiltere', 'Australia/Sydney': 'Avustralya' } as Record<string, string>,
    toSummer: (c: string) => `${c} yaz saatine geçti`,
    toWinter: (c: string) => `${c} kış saatine döndü`,
    toSummerFuture: (c: string) => `${c} yaz saatine geçiyor`,
    toWinterFuture: (c: string) => `${c} kış saatine dönüyor`,
    sameLocal: (s: string, t: string) => `${s} seansının senin saatinle açılışı değişmedi (${t}).`,
    movedLocal: (s: string, a: string, b: string) => `${s} seansı artık senin saatinle ${a}'da açılıyor (önce ${b}).`,
    gapFor: (d: number, g: number) => `London–NY farkı ${d} gün boyunca ${g} saat (normalde 5).`,
    gapBack: (g: number) => `London–NY farkı yeniden ${g} saat.`,
    earlyClose: 'erken kapanış',
    lowLiq: 'Noel – Yılbaşı düşük likidite',
  },
};

export type EngineStrings = (typeof S)['en'];
export function es(lang: Lang | undefined): EngineStrings {
  return S[lang ?? 'en'] ?? S.en;
}

/** Calendar event display names, keyed by the id prefix the pipeline writes (`<key>-YYYY-MM-DD`). */
const EVENT_NAMES: Record<string, { en: string; tr: string }> = {
  cpi: { en: 'CPI', tr: 'TÜFE (CPI)' },
  nfp: { en: 'Non-Farm Payrolls', tr: 'Tarım Dışı İstihdam (NFP)' },
  ppi: { en: 'PPI', tr: 'ÜFE (PPI)' },
  jolts: { en: 'JOLTS Job Openings', tr: 'JOLTS İş İlanları' },
  eci: { en: 'Employment Cost Index', tr: 'İstihdam Maliyet Endeksi' },
  pce: { en: 'PCE / Personal Income', tr: 'PCE / Kişisel Gelir' },
  trade: { en: 'Trade Balance', tr: 'Dış Ticaret Dengesi' },
  claims: { en: 'Initial Jobless Claims', tr: 'İşsizlik Başvuruları' },
  fomc: { en: 'FOMC Rate Decision', tr: 'FOMC Faiz Kararı' },
  ecb: { en: 'ECB Rate Decision', tr: 'ECB Faiz Kararı' },
  boe: { en: 'BoE Rate Decision', tr: 'BoE Faiz Kararı' },
  boj: { en: 'BoJ Rate Decision', tr: 'BoJ Faiz Kararı' },
};

export function eventKey(e: Pick<CalendarEvent, 'id'>): string {
  return e.id.replace(/-\d{4}-\d{2}-\d{2}$/, '');
}

export function eventName(e: Pick<CalendarEvent, 'id' | 'name' | 'impact'>, lang: Lang | undefined): string {
  const k = eventKey(e);
  const l = lang ?? 'en';
  if (k === 'gdp') return l === 'tr' ? (e.impact === 'high' ? 'GSYH (Öncü)' : 'GSYH (Revize)') : e.impact === 'high' ? 'GDP (Advance)' : 'GDP (Revised)';
  return EVENT_NAMES[k]?.[l] ?? e.name;
}

export function holidayName(h: Holiday, lang: Lang | undefined): string {
  const s = es(lang);
  if (h.kind === 'low-liquidity') return s.lowLiq;
  if (h.kind === 'early-close') return `${h.name} (${s.earlyClose})`;
  return h.name;
}
