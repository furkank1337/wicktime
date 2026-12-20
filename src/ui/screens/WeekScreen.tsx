import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { KILLZONES, SESSIONS, dstNotices, eventName, findConflicts, fmtTime, holidayName, holidaysBetween, nextDayStart, toZoned, weekStart, windowInstances } from '../../engine';
import { useT } from '../../i18n';
import { useStore } from '../../state/store';
import { Card, Dot, H, Sub, useNow } from '../components';
import { useCountUp } from '../motion';
import { Icon, MarketTag } from '../Icon';
import { useTheme } from '../theme';

const DAY = 86_400_000;

function Stat({ value, label, color }: { value: number; label: string; color: string }) {
  const th = useTheme();
  const v = useCountUp(value);
  return (
    <View style={{ flex: 1, backgroundColor: th.cardHi, borderRadius: 14, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: th.border }}>
      <Text style={{ color, fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{v}</Text>
      <Text style={{ color: th.sub, fontSize: 11, fontWeight: '600', marginTop: 2 }}>{label}</Text>
    </View>
  );
}

export function WeekScreen() {
  const T = useT();
  const th = useTheme();
  const now = useNow(60_000);
  const settings = useStore((s) => s.settings);
  const events = useStore((s) => s.calendar.events);
  const [off, setOff] = useState(0);
  const z = settings.displayZone;
  const L = settings.language;

  const w = useMemo(() => {
    const ws = weekStart(z, weekStart(z, now) + off * 7 * DAY + 3 * 3_600_000);
    const days: number[] = [ws];
    for (let i = 1; i < 7; i++) days.push(nextDayStart(z, days[i - 1]));
    const we = nextDayStart(z, days[6]);
    const hol = holidaysBetween(ws, we);
    const kzs = windowInstances(KILLZONES.filter((k) => settings.killzonesOn.includes(k.id)), ws, we, hol);
    const sess = windowInstances(SESSIONS.filter((k) => settings.sessionsOn.includes(k.id)), ws, we, hol);
    const evs = events.filter((e) => e.t >= ws && e.t < we && e.impact !== 'low');
    const conflicts = findConflicts([...kzs, ...sess], evs, z, settings.use24h, L);
    const dst = dstNotices(ws, we, z, settings.use24h, L);
    return { ws, we, days, hol, evs, conflicts, dst };
  }, [now, off, z, settings, events, L]);

  const a = toZoned(z, w.ws + 3_600_000);
  const b = toZoned(z, w.we - 3_600_000);
  const high = w.evs.filter((e) => e.impact === 'high').length;
  const holCount = w.hol.filter((h) => h.kind === 'closed').length;
  let i = 1;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Card i={0}>
        <H
          right={
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <Pressable onPress={() => setOff((x) => x - 1)} hitSlop={8}>
                <Text style={{ color: th.text, fontSize: 22 }}>‹</Text>
              </Pressable>
              <Pressable onPress={() => setOff(0)} hitSlop={8}>
                <Text style={{ color: off === 0 ? th.accent : th.sub, fontWeight: '700', marginTop: 4 }}>{T.week.thisWeek}</Text>
              </Pressable>
              <Pressable onPress={() => setOff((x) => x + 1)} hitSlop={8}>
                <Text style={{ color: th.text, fontSize: 22 }}>›</Text>
              </Pressable>
            </View>
          }
        >
          {a.d} {T.months[a.m - 1].slice(0, 3)} – {b.d} {T.months[b.m - 1].slice(0, 3)}
        </H>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          <Stat value={high} label={T.week.statHigh} color={th.danger} />
          <Stat value={holCount} label={T.week.statHol} color={th.info} />
          <Stat value={w.conflicts.length} label={T.week.statCf} color={th.warn} />
        </View>
        <Sub style={{ marginTop: 8 }}>{T.week.summary(high, holCount, w.conflicts.length, w.dst.length)}</Sub>
      </Card>

      {w.dst.map((n) => (
        <Card key={n.id} i={i++} style={{ borderColor: th.info }}>
          <H icon="clock" iconColor={th.info}>{n.title}</H>
          <Sub>
            {T.days[toZoned(z, n.at).dow]} {fmtTime(z, n.at, settings.use24h)} • {n.body}
          </Sub>
        </Card>
      ))}

      {w.days.map((ds) => {
        const de = nextDayStart(z, ds);
        const p = toZoned(z, ds + 3_600_000);
        const evs = w.evs.filter((e) => e.t >= ds && e.t < de);
        const hol = w.hol.filter((h) => h.start < de && h.end > ds);
        const cf = w.conflicts.filter((c) => c.event.t >= ds && c.event.t < de);
        const isToday = now >= ds && now < de;
        if (p.dow === 6 && evs.length === 0 && hol.length === 0) return null;
        return (
          <Card key={ds} i={i++} style={isToday ? { borderColor: th.accent } : undefined}>
            <H>
              {T.dateLine(p.d, T.months[p.m - 1], T.days[p.dow])}
              {isToday ? T.week.today : ''}
            </H>
            {hol.map((h) => (
              <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                <MarketTag market={h.market} />
                <Sub style={{ flexShrink: 1 }}>{holidayName(h, L)}</Sub>
              </View>
            ))}
            {evs.length === 0 && hol.length === 0 && <Sub>{p.dow === 0 ? T.week.sundayOpen : T.week.noNews}</Sub>}
            {evs.map((e) => (
              <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 4 }}>
                <Text style={{ color: th.text, width: 54, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{fmtTime(z, e.t, settings.use24h)}</Text>
                <Dot color={e.impact === 'high' ? th.danger : th.orange} />
                <Text style={{ color: th.text, marginLeft: 8, flex: 1 }} numberOfLines={1}>
                  {e.ccy} {eventName(e, L)}
                </Text>
              </View>
            ))}
            {cf.map((c) => (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 4 }}>
                <Icon name="alert" size={13} color={th.warn} style={{ marginRight: 6, marginTop: 2 }} />
                <Sub style={{ color: th.warn, flexShrink: 1 }}>{c.text}</Sub>
              </View>
            ))}
          </Card>
        );
      })}
    </ScrollView>
  );
}
