import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { fmtHHMM, toZoned, type CalendarEvent, type ClosedSpan, type Holiday, type WindowInstance, type ZoneId } from '../engine';
import { GrowX, Pulse } from './motion';
import { useTheme } from './theme';

type Props = {
  dayStart: number;
  dayEnd: number;
  zone: ZoneId;
  use24h: boolean;
  now: number;
  sessions: WindowInstance[];
  killzones: WindowInstance[];
  events: CalendarEvent[];
  holidays: Holiday[];
  closed: ClosedSpan[];
  sessionOrder: string[];
};

const LANE_H = 18;
const GAP = 5;
const LABEL_W = 40;

/**
 * Horizontal 24h bar in the display zone: one lane per session, a killzone lane, news ticks, now line.
 * Blocks grow in from the left, lane by lane, when the bar appears or the day changes.
 */
export function SessionBar(p: Props) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const span = p.dayEnd - p.dayStart;
  const x = (ts: number) => ((Math.min(Math.max(ts, p.dayStart), p.dayEnd) - p.dayStart) / span) * w;
  const lanes = p.sessionOrder.map((id) => ({ id, items: p.sessions.filter((s) => s.def.id === id) }));
  const height = (lanes.length + 1) * (LANE_H + GAP);
  const inDay = (a: number, b: number) => b > p.dayStart && a < p.dayEnd;
  const nowIn = p.now >= p.dayStart && p.now < p.dayEnd;
  // hour ticks every 3h in the display zone (handles 23/25h days)
  const ticks: { t: number; label: string }[] = [];
  for (let ts = p.dayStart; ts < p.dayEnd; ts += 3_600_000) {
    const z = toZoned(p.zone, ts);
    if (z.mm === 0 && z.hh % 3 === 0) ticks.push({ t: ts, label: p.use24h ? String(z.hh).padStart(2, '0') : fmtHHMM(z.hh, 0, false).replace(':00', '') });
  }

  const block = (s: WindowInstance, lane: number, label: string) => {
    const on = p.now >= s.start && p.now < s.end;
    const left = x(s.start);
    const width = Math.max(2, x(s.end) - left);
    const showLabel = width > 10 + label.length * 6.5;
    const inner = (
      <View
        style={{
          flex: 1,
          borderRadius: 6,
          justifyContent: 'center',
          paddingHorizontal: 5,
          overflow: 'hidden',
          backgroundColor: s.def.color,
          opacity: on ? 1 : s.holiday ? 0.25 : 0.45,
          borderWidth: on ? 1.5 : 0,
          borderColor: t.now,
        }}
      >
        {showLabel && (
          <Text style={{ color: t.blockText, fontSize: 10, fontWeight: '800' }} numberOfLines={1}>
            {label}
          </Text>
        )}
      </View>
    );
    return (
      <GrowX key={s.key} delay={lane * 70} replayKey={p.dayStart} style={{ position: 'absolute', top: lane * (LANE_H + GAP), left, width, height: LANE_H }}>
        {on ? (
          <Pulse style={{ flex: 1 }} min={0.8}>
            {inner}
          </Pulse>
        ) : (
          inner
        )}
      </GrowX>
    );
  };

  const label = { color: t.sub, fontSize: 10, fontWeight: '700' as const, lineHeight: LANE_H, height: LANE_H };

  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: LABEL_W }}>
          {lanes.map((l) => (
            <Text key={l.id} style={[label, { marginBottom: GAP }]} numberOfLines={1}>
              {l.items[0]?.def.short ?? l.id.slice(0, 3).toUpperCase()}
            </Text>
          ))}
          <Text style={label}>KZ</Text>
        </View>
        <View style={{ flex: 1, height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          {w > 0 && (
            <>
              {[...lanes, { id: 'kz', items: [] }].map((_, i) => (
                <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: i * (LANE_H + GAP), height: LANE_H, borderRadius: 6, backgroundColor: t.rail }} />
              ))}
              {[...p.closed, ...p.holidays.filter((h) => h.kind !== 'early-close')]
                .filter((c) => inDay(c.start, c.end))
                .map((c, i) => (
                  <View key={`c${i}`} style={{ position: 'absolute', top: 0, left: x(c.start), width: Math.max(1, x(c.end) - x(c.start)), height: height - GAP, backgroundColor: t.band }} />
                ))}
              {lanes.map((l, i) => l.items.filter((s) => inDay(s.start, s.end)).map((s) => block(s, i, s.def.label)))}
              {p.killzones.filter((k) => inDay(k.start, k.end)).map((k) => block(k, lanes.length, k.def.short))}
              {p.events
                .filter((e) => e.t >= p.dayStart && e.t < p.dayEnd && e.impact !== 'low')
                .map((e) => (
                  <View key={e.id} style={{ position: 'absolute', top: 0, left: x(e.t) - 1, width: 2, borderRadius: 1, height: height - GAP, backgroundColor: e.impact === 'high' ? t.danger : t.orange }} />
                ))}
              {nowIn && (
                <Pulse style={{ position: 'absolute', top: -1, left: x(p.now) - 1, width: 2, height: height + 2 }} min={0.55}>
                  <View style={{ flex: 1, backgroundColor: t.now, borderRadius: 1 }} />
                </Pulse>
              )}
            </>
          )}
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginTop: 2 }}>
        <View style={{ width: LABEL_W }} />
        <View style={{ flex: 1, height: 14 }}>
          {w > 0 &&
            ticks.map((tk) => (
              <Text key={tk.t} style={{ position: 'absolute', width: 16, textAlign: 'center', color: t.dim, fontSize: 9, left: Math.min(Math.max(x(tk.t) - 8, 0), w - 16) }}>
                {tk.label}
              </Text>
            ))}
        </View>
      </View>
    </View>
  );
}
