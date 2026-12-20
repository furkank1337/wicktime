import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import {
  KILLZONES,
  SESSIONS,
  closedSpans,
  dstFutureTitle,
  dstNotices,
  eventName,
  findConflicts,
  fmtTime,
  holidayName,
  holidaysBetween,
  nextDayStart,
  nextWeeklyClose,
  overlaps,
  startOfDay,
  toZoned,
  windowInstances,
  type Holiday,
  type ZoneId,
} from '../../engine';
import { fmtDuration, useT, type Strings } from '../../i18n';
import { useStore } from '../../state/store';
import { refresh, unmute } from '../../state/orchestrator';
import { Bridge } from '../../../modules/session-bridge';
import { coverageEnd } from '../../engine';
import { askCalendarSync, fmtDay } from '../calendarSync';
import { ENDS_SOON } from './CalendarScreen';
import { Button, Card, Dot, H, Sub, useNow } from '../components';
import { Appear, GrowX } from '../motion';
import { MarketTag } from '../Icon';
import { SessionBar } from '../SessionBar';
import { useStyles, useTheme, type Theme } from '../theme';

const DAY = 86_400_000;
const zoneShort = (z: ZoneId, t: Strings) => (z === 'device' ? t.zone.device : z === 'America/New_York' ? t.zone.ny : t.zone.utc);

const styles = (t: Theme) =>
  ({
    header: { marginBottom: 14, marginTop: 4 },
    date: { color: t.sub, fontSize: 14, fontWeight: '600' },
    clock: { color: t.text, fontSize: 44, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: 0.5 },
    nav: { color: t.text, fontSize: 24, fontWeight: '700', lineHeight: 24 },
    navTxt: { color: t.sub, fontSize: 13, fontWeight: '700' },
    legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
    legendTxt: { color: t.sub, fontSize: 11 },
    rowTitle: { color: t.text, fontSize: 15, fontWeight: '600' },
    rowSub: { color: t.sub, fontSize: 12, marginTop: 1 },
    rowRight: { color: t.accent, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'], marginLeft: 10, flexShrink: 0 },
    progBg: { height: 4, borderRadius: 2, backgroundColor: t.rail, marginTop: 6, marginLeft: 20, overflow: 'hidden' },
  }) as const;

export function TodayScreen() {
  const T = useT();
  const th = useTheme();
  const st = useStyles(styles);
  const now = useNow(1000);
  const minute = Math.floor(now / 60_000);
  const settings = useStore((s) => s.settings);
  const events = useStore((s) => s.calendar.events);
  const caps = useStore((s) => s.caps);
  const [dayOffset, setDayOffset] = useState(0);
  const z = settings.displayZone;
  const L = settings.language;
  const h24 = settings.use24h;

  const d = useMemo(() => {
    const t = minute * 60_000;
    const dayStart = startOfDay(z, startOfDay(z, t) + dayOffset * DAY + 3 * 3_600_000);
    const dayEnd = nextDayStart(z, dayStart);
    const from = Math.min(dayStart, t) - DAY;
    const to = Math.max(dayEnd, t) + 2 * DAY;
    const hol = holidaysBetween(from, to);
    const sessions = windowInstances(SESSIONS.filter((x) => settings.sessionsOn.includes(x.id)), from, to, hol);
    const kzs = windowInstances(KILLZONES.filter((x) => settings.killzonesOn.includes(x.id)), from, to, hol);
    const conflicts = settings.conflictWarn ? findConflicts([...sessions, ...kzs], events.filter((e) => e.t > t && e.t < t + 2 * DAY), z, h24, L) : [];
    const dst = dstNotices(t - 3 * DAY, t + 7 * DAY, z, h24, L);
    return { dayStart, dayEnd, hol, sessions, kzs, conflicts, dst, closed: closedSpans(from, to), ov: overlaps(sessions) };
  }, [minute, dayOffset, z, settings, events, h24, L]);

  const holLabel = (name: string) => {
    const h = d.hol.find((x: Holiday) => x.name === name);
    return h ? holidayName(h, L) : name;
  };

  const zp = toZoned(z, d.dayStart + 3_600_000);
  const nowZ = toZoned(z, now);
  const clock = `${String(nowZ.hh).padStart(2, '0')}:${String(nowZ.mm).padStart(2, '0')}:${String(new Date(now).getUTCSeconds()).padStart(2, '0')}`;

  const activeS = d.sessions.filter((s) => now >= s.start && now < s.end);
  const activeK = d.kzs.filter((s) => now >= s.start && now < s.end);
  const activeOv = d.ov.find((o) => now >= o.start && now < o.end);
  const closedNow = d.closed.find((c) => now >= c.start && now < c.end);
  const weeklyClose = nextWeeklyClose(now);
  const holToday = d.hol.filter((h) => now >= h.start && now < h.end);

  type Up = { key: string; t: number; label: string; sub: string; color: string };
  const upcoming: Up[] = [
    ...d.sessions.filter((s) => s.start > now).map((s) => ({ key: s.key, t: s.start, label: T.today.open(s.def.label), sub: s.holiday ? T.today.holiday(holLabel(s.holiday)) : T.today.session, color: s.def.color })),
    ...d.kzs.filter((s) => s.start > now).map((s) => ({ key: s.key, t: s.start, label: s.def.label, sub: T.today.killzone, color: s.def.color })),
    ...events
      .filter((e) => e.t > now && e.impact !== 'low')
      .map((e) => ({ key: e.id, t: e.t, label: `${e.ccy} ${eventName(e, L)}`, sub: e.impact === 'high' ? T.today.high : T.today.medium, color: e.impact === 'high' ? th.danger : th.orange })),
  ]
    .filter((u) => u.t < now + 30 * 3_600_000)
    .sort((a, b) => a.t - b.t)
    .slice(0, 8);

  const dstSoon = d.dst.find((n) => Math.abs(n.at - now) < 7 * DAY);
  const dur = (ms: number) => fmtDuration(ms, T);
  let i = 1; // stagger index for cards in render order

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Appear i={0} style={st.header}>
        <Text style={st.date}>{T.dateLine(zp.d, T.months[zp.m - 1], T.days[zp.dow])}</Text>
        <Text style={st.clock}>{clock}</Text>
        <Sub>
          {zoneShort(z, T)}
          {z !== 'America/New_York' ? ` · NY ${fmtTime('America/New_York', now, h24)}` : ''}
          {` · LDN ${fmtTime('Europe/London', now, h24)}`}
          {z !== 'device' ? ` · ${T.local} ${fmtTime('device', now, h24)}` : ''}
        </Sub>
      </Appear>

      {settings.mutedUntil > now && (
        <Card i={i++} style={{ borderColor: th.warn }}>
          <H
            icon="bellOff"
            iconColor={th.warn}
            right={
              <Pressable onPress={unmute} hitSlop={6}>
                <Text style={{ color: th.accent, fontWeight: '700' }}>{T.today.unmute}</Text>
              </Pressable>
            }
          >
            {T.today.mutedTitle}
          </H>
          <Sub>{T.today.mutedBody(fmtTime('device', settings.mutedUntil, h24))}</Sub>
        </Card>
      )}

      {caps && caps.platform !== 'web' && caps.notifications !== 'granted' && (
        <Card i={i++} style={{ borderColor: th.danger }}>
          <H>{T.today.noPermTitle}</H>
          <Sub>{T.today.noPermBody}</Sub>
          <Button label={T.today.allow} onPress={() => (caps.notifications === 'denied' ? Bridge.openSettings('notifications') : Bridge.requestPermissions().then(() => refresh('settings')))} />
        </Card>
      )}

      {!settings.calendarSync && coverageEnd(events) - now < ENDS_SOON && (
        <Card i={i++} style={{ borderColor: th.warn }}>
          <Sub>{T.cal.endsSoon(fmtDay(coverageEnd(events), T))}</Sub>
          <Button kind="ghost" label={T.cal.turnOn} onPress={() => askCalendarSync(T)} />
        </Card>
      )}

      {dstSoon && settings.dstNotice && (
        <Card i={i++} style={{ borderColor: th.info }}>
          <H icon="clock" iconColor={th.info}>{dstSoon.at > now ? T.today.dstIn(dur(dstSoon.at - now)) : dstSoon.title}</H>
          <Sub>
            {dstSoon.at > now ? `${dstFutureTitle(dstSoon, L)}. ` : ''}
            {dstSoon.body}
          </Sub>
        </Card>
      )}

      {holToday.length > 0 && (
        <Card i={i++} style={{ borderColor: th.dim }}>
          <H>{T.today.holTitle}</H>
          {holToday.map((h) => (
            <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <MarketTag market={h.market} />
              <Sub style={{ flexShrink: 1 }}>{holidayName(h, L)}</Sub>
            </View>
          ))}
        </Card>
      )}

      <Card i={i++}>
        <H
          right={
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <Pressable onPress={() => setDayOffset((x) => x - 1)} hitSlop={8}>
                <Text style={st.nav}>‹</Text>
              </Pressable>
              <Pressable onPress={() => setDayOffset(0)} hitSlop={8}>
                <Text style={[st.navTxt, dayOffset === 0 && { color: th.accent }]}>{T.today.todayBtn}</Text>
              </Pressable>
              <Pressable onPress={() => setDayOffset((x) => x + 1)} hitSlop={8}>
                <Text style={st.nav}>›</Text>
              </Pressable>
            </View>
          }
        >
          {T.today.sessions}
        </H>
        <SessionBar
          dayStart={d.dayStart}
          dayEnd={d.dayEnd}
          zone={z}
          use24h={h24}
          now={now}
          sessions={d.sessions}
          killzones={d.kzs}
          events={events}
          holidays={d.hol}
          closed={d.closed}
          sessionOrder={SESSIONS.map((x) => x.id).filter((id) => settings.sessionsOn.includes(id))}
        />
        <View style={st.legend}>
          <Legend color={th.warn} label={T.today.legendKz} />
          <Legend color={th.danger} label={T.today.legendHigh} />
          <Legend color={th.orange} label={T.today.legendMed} />
          <Legend color={th.band} label={T.today.legendClosed} />
        </View>
      </Card>

      <Card i={i++}>
        <H>{T.today.now}</H>
        {closedNow ? (
          <Row color={th.dim} title={T.today.closedWeekend} right={T.today.opensIn(dur(closedNow.end - now))} sub={`${fmtTime(z, closedNow.end, h24)} • ${T.today.sundayOpen}`} />
        ) : activeS.length === 0 ? (
          <Sub>{T.today.noActive}</Sub>
        ) : (
          activeS.map((s) => (
            <Row
              key={s.key}
              color={s.def.color}
              title={s.def.label + (s.holiday ? ` (${holLabel(s.holiday)})` : '')}
              sub={`${fmtTime(z, s.start, h24)} – ${fmtTime(z, s.end, h24)}`}
              right={T.today.endsIn(dur(s.end - now))}
              progress={(now - s.start) / (s.end - s.start)}
            />
          ))
        )}
        {activeK.map((k) => (
          <Row key={k.key} color={k.def.color} title={k.def.label} sub={T.today.kzActive} right={T.today.endsIn(dur(k.end - now))} progress={(now - k.start) / (k.end - k.start)} />
        ))}
        {activeOv && <Sub style={{ marginTop: 6 }}>{T.today.overlap(activeOv.labels.join(' + '), dur(activeOv.end - now))}</Sub>}
        {!closedNow && weeklyClose - now < 24 * 3_600_000 && <Sub style={{ marginTop: 6, color: th.warn }}>{T.today.weeklyClose(dur(weeklyClose - now), fmtTime(z, weeklyClose, h24))}</Sub>}
      </Card>

      <Card i={i++}>
        <H>{T.today.upNext}</H>
        {upcoming.length === 0 && <Sub>{T.today.nothingSoon}</Sub>}
        {upcoming.map((u) => (
          <Row key={u.key} color={u.color} title={u.label} sub={`${fmtTime(z, u.t, h24)} • ${u.sub}`} right={dur(u.t - now)} />
        ))}
      </Card>

      {d.conflicts.length > 0 && (
        <Card i={i++} style={{ borderColor: th.warn }}>
          <H icon="alert" iconColor={th.warn}>{T.today.conflicts}</H>
          {d.conflicts.slice(0, 6).map((c) => (
            <Sub key={c.id} style={{ marginBottom: 4 }}>
              {c.text}
            </Sub>
          ))}
        </Card>
      )}
    </ScrollView>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  const st = useStyles(styles);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Dot color={color} />
      <Text style={st.legendTxt}>{label}</Text>
    </View>
  );
}

function Row({ color, title, sub, right, progress }: { color: string; title: string; sub?: string; right?: string; progress?: number }) {
  const st = useStyles(styles);
  return (
    <View style={{ paddingVertical: 7 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Dot color={color} size={10} />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={st.rowTitle}>{title}</Text>
          {sub ? <Text style={st.rowSub}>{sub}</Text> : null}
        </View>
        {right ? <Text style={st.rowRight}>{right}</Text> : null}
      </View>
      {progress !== undefined && (
        <View style={st.progBg}>
          <GrowX delay={180} style={{ height: 4, borderRadius: 2, backgroundColor: color, width: `${Math.round(Math.min(1, Math.max(0, progress)) * 1000) / 10}%` }} />
        </View>
      )}
    </View>
  );
}
