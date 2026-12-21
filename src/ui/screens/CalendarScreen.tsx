import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { coverageEnd, eventName, fmtTime, startOfDay, toZoned, type Impact } from '../../engine';
import { fmtDuration, useT } from '../../i18n';
import { useStore } from '../../state/store';
import { refresh } from '../../state/orchestrator';
import { remoteConfigured } from '../../state/sync';
import { Button, Card, Chip, Dot, H, Sub, useNow } from '../components';
import { askCalendarSync, fmtDay } from '../calendarSync';
import { BUNDLED_UNTIL } from '../../state/store';
import { Appear } from '../motion';
import { useTheme } from '../theme';
import { Page } from '../layout';

const CCYS = ['USD', 'EUR', 'GBP', 'JPY'];
/** Warn this long before the calendar data runs out (offline mode). */
export const ENDS_SOON = 45 * 86_400_000;

export function CalendarScreen() {
  const T = useT();
  const th = useTheme();
  const now = useNow(30_000);
  const settings = useStore((s) => s.settings);
  const cal = useStore((s) => s.calendar);
  const sync = useStore((s) => s.sync);
  const [impact, setImpact] = useState<Impact[]>(['high', 'medium']);
  const [ccy, setCcy] = useState<string[]>(CCYS);
  const z = settings.displayZone;
  const L = settings.language;

  const groups = useMemo(() => {
    const list = cal.events.filter((e) => e.t > now - 24 * 3_600_000 && impact.includes(e.impact) && ccy.includes(e.ccy)).slice(0, 200);
    const map = new Map<number, typeof list>();
    for (const e of list) {
      const k = startOfDay(z, e.t);
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return Array.from(map.entries());
  }, [cal.events, impact, ccy, now, z]);

  const toggle = <V,>(arr: V[], v: V) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <Page flow="columns">
      <Card i={0} span="full">
        <H>{T.cal.title}</H>
        <Sub>
          {cal.source === 'remote' ? T.cal.srcRemote + (cal.lastSync ? T.cal.updated(fmtTime('device', cal.lastSync, settings.use24h)) : '') : T.cal.builtIn(fmtDay(BUNDLED_UNTIL, T))}
        </Sub>
        {!settings.calendarSync && remoteConfigured && (
          <Pressable onPress={() => askCalendarSync(T)} hitSlop={6}>
            <Text style={{ color: th.accent, fontSize: 13, fontWeight: '700', marginTop: 6 }}>{T.cal.turnOn}</Text>
          </Pressable>
        )}
        {!settings.calendarSync && coverageEnd(cal.events) - now < ENDS_SOON && <Sub style={{ color: th.warn, marginTop: 6 }}>{T.cal.endsSoon(fmtDay(coverageEnd(cal.events), T))}</Sub>}
        {settings.calendarSync && sync.error ? <Sub style={{ color: th.danger, marginTop: 4 }}>{T.cal.syncErr(sync.error)}</Sub> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          <Chip label={T.cal.high} on={impact.includes('high')} color={th.danger} onPress={() => setImpact((a) => toggle(a, 'high'))} />
          <Chip label={T.cal.medium} on={impact.includes('medium')} color={th.orange} onPress={() => setImpact((a) => toggle(a, 'medium'))} />
          {CCYS.map((c) => (
            <Chip key={c} label={c} on={ccy.includes(c)} onPress={() => setCcy((a) => toggle(a, c))} />
          ))}
        </View>
        {remoteConfigured && settings.calendarSync && <Button kind="ghost" label={sync.running ? T.cal.refreshing : T.cal.refresh} disabled={sync.running} onPress={() => refresh('manual')} />}
      </Card>

      {groups.length === 0 && <Sub>{T.cal.empty}</Sub>}
      {groups.map(([day, list], gi) => {
        const p = toZoned(z, day + 3_600_000);
        return (
          <Card key={day} i={gi + 1} weight={2 + list.length}>
            <H>{T.dateLine(p.d, T.months[p.m - 1], T.days[p.dow])}</H>
            {list.map((e) => {
              const past = e.t <= now;
              return (
                <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 7, opacity: past ? 0.45 : 1 }}>
                  <Text style={{ color: th.text, width: 58, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                    {fmtTime(z, e.t, settings.use24h)}
                    {e.approx ? '~' : ''}
                  </Text>
                  <Dot color={e.impact === 'high' ? th.danger : e.impact === 'medium' ? th.orange : th.dim} />
                  <Text style={{ color: th.sub, width: 42, marginLeft: 8, fontSize: 13, fontWeight: '700' }}>{e.ccy}</Text>
                  <Text style={{ color: th.text, flex: 1, fontSize: 14 }} numberOfLines={2}>
                    {eventName(e, L)}
                  </Text>
                  <Text style={{ color: past ? th.dim : th.accent, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{past ? T.cal.released : fmtDuration(e.t - now, T)}</Text>
                </View>
              );
            })}
          </Card>
        );
      })}
      <Appear i={Math.min(groups.length + 1, 10)} span="full">
        <Sub style={{ textAlign: 'center', marginTop: 8 }}>{T.cal.approxNote}</Sub>
      </Appear>
    </Page>
  );
}
