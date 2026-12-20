import type { ZoneId } from './tz';

export type WindowKind = 'session' | 'killzone';

export type WindowDef = {
  id: string;
  kind: WindowKind;
  label: string;
  short: string;
  zone: ZoneId;
  start: string; // HH:MM local to zone
  end: string; // HH:MM local to zone (end <= start means next day)
  color: string;
};

/** A concrete occurrence of a window, clipped to forex trading hours. */
export type WindowInstance = {
  key: string; // `${defId}@${start}` – stable across recomputes
  def: WindowDef;
  start: number;
  end: number;
  /** Market holiday that overlaps the instance (dimmed, "düşük likidite"). */
  holiday?: string;
};

export type Impact = 'high' | 'medium' | 'low';

export type CalendarEvent = {
  id: string;
  t: number; // UTC ms
  ccy: string; // USD, EUR, GBP, JPY …
  name: string;
  impact: Impact;
  src?: string;
  approx?: boolean; // time not fixed by publisher (e.g. BoJ)
};

export type Holiday = {
  id: string;
  market: 'US' | 'UK' | 'GLOBAL';
  name: string;
  start: number;
  end: number;
  kind: 'closed' | 'early-close' | 'low-liquidity';
};

export type ClosedSpan = { start: number; end: number; reason: 'weekend' };

export type Conflict = {
  id: string;
  window: WindowInstance;
  event: CalendarEvent;
  text: string;
};

export type DstNotice = {
  id: string;
  at: number; // transition instant
  zone: ZoneId;
  title: string;
  body: string;
};
