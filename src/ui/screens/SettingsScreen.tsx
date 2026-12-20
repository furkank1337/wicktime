import React from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { APP_NAME, APP_VERSION, CONTACT_EMAIL, PUBLISHER, RELEASES_URL } from '../../config';
import { KILLZONES, SESSIONS, fmtTime, type Lang, type ZoneId } from '../../engine';
import { useT } from '../../i18n';
import { BUNDLED_UNTIL, updateSettings, useStore } from '../../state/store';
import { askCalendarSync, disableCalendarSync, fmtDay } from '../calendarSync';
import { Card, Chip, H, Sub, ToggleRow } from '../components';
import { THEMES, THEME_ORDER, useTheme } from '../theme';

const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'tr', label: 'Türkçe' },
];

/** Miniature of the theme: its background, a glass card, a few session bars and the accent. */
function ThemeSwatch({ id, on, label, onPress }: { id: keyof typeof THEMES; on: boolean; label: string; onPress: () => void }) {
  const th = THEMES[id];
  const cur = useTheme();
  const bars = [
    { l: 8, w: 30, c: SESSIONS[0].color },
    { l: 22, w: 30, c: SESSIONS[1].color },
    { l: 34, w: 28, c: SESSIONS[2].color },
    { l: 44, w: 22, c: SESSIONS[3].color },
  ];
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ alignItems: 'center', width: 60, transform: [{ scale: pressed ? 0.95 : 1 }] })} accessibilityRole="radio" accessibilityState={{ selected: on }}>
      <View style={{ width: 56, height: 76, borderRadius: 14, overflow: 'hidden', borderWidth: on ? 2.5 : 1, borderColor: on ? cur.accent : cur.border, backgroundColor: th.bg }}>
        <Image source={th.mesh} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" />
        <View style={{ position: 'absolute', left: 5, right: 5, top: 8, height: 40, borderRadius: 7, backgroundColor: th.card, borderWidth: 0.5, borderColor: th.border }}>
          {bars.map((b, i) => (
            <View key={i} style={{ position: 'absolute', left: (b.l / 66) * 46, width: (b.w / 66) * 46, top: 5 + i * 8, height: 5, borderRadius: 3, backgroundColor: b.c, opacity: i === 2 ? 1 : 0.5 }} />
          ))}
          <View style={{ position: 'absolute', left: 30, top: 2, width: 1.5, height: 36, backgroundColor: th.now }} />
        </View>
        <View style={{ position: 'absolute', left: 5, right: 5, bottom: 8, height: 12, borderRadius: 6, backgroundColor: th.accent }} />
      </View>
      <Text style={{ color: on ? cur.text : cur.sub, fontSize: 12, fontWeight: on ? '800' : '600', marginTop: 5 }}>{label}</Text>
    </Pressable>
  );
}

export function SettingsScreen() {
  const T = useT();
  const S = T.settings;
  const th = useTheme();
  const s = useStore((x) => x.settings);
  const cal = useStore((x) => x.calendar);
  const toggleIn = (arr: string[], id: string) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);
  const zones: { id: ZoneId; label: string }[] = [
    { id: 'device', label: S.zones.device },
    { id: 'America/New_York', label: S.zones.ny },
    { id: 'UTC', label: S.zones.utc },
  ];

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Card i={0}>
        <H>{S.language}</H>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {LANGS.map((l) => (
            <Chip key={l.id} label={l.label} on={s.language === l.id} onPress={() => updateSettings((x) => ({ ...x, language: l.id }))} />
          ))}
        </View>
      </Card>

      <Card i={1}>
        <H>{S.theme}</H>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
          {THEME_ORDER.map((id) => (
            <ThemeSwatch key={id} id={id} label={S.themes[id]} on={s.theme === id} onPress={() => updateSettings((x) => ({ ...x, theme: id }))} />
          ))}
        </View>
      </Card>

      <Card i={2}>
        <H>{T.sync.cardTitle}</H>
        <Sub>{T.sync.coverage(fmtDay(BUNDLED_UNTIL, T))}</Sub>
        <ToggleRow label={T.sync.toggle} hint={s.calendarSync ? T.sync.hintOn : T.sync.hintOff} value={s.calendarSync} onChange={(v) => (v ? askCalendarSync(T) : disableCalendarSync())} />
        {s.calendarSync && cal.source === 'remote' && cal.lastSync > 0 && <Sub>{T.sync.lastUpdate(`${fmtDay(cal.lastSync, T)} ${fmtTime('device', cal.lastSync, s.use24h)}`)}</Sub>}
      </Card>

      <Card i={3}>
        <H>{S.zoneTitle}</H>
        <Sub>{S.zoneHint}</Sub>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          {zones.map((z) => (
            <Chip key={z.id} label={z.label} on={s.displayZone === z.id} onPress={() => updateSettings((x) => ({ ...x, displayZone: z.id }))} />
          ))}
        </View>
        <ToggleRow label={S.h24} value={s.use24h} onChange={(v) => updateSettings((x) => ({ ...x, use24h: v }))} />
      </Card>

      <Card i={4}>
        <H>{S.sessions}</H>
        {SESSIONS.map((x) => (
          <ToggleRow
            key={x.id}
            label={x.label}
            hint={`${x.start}–${x.end} · ${S.localTo(x.zone.split('/')[1].replace('_', ' '))}`}
            value={s.sessionsOn.includes(x.id)}
            onChange={() => updateSettings((st) => ({ ...st, sessionsOn: toggleIn(st.sessionsOn, x.id) }))}
          />
        ))}
      </Card>

      <Card i={5}>
        <H>{S.killzones}</H>
        {KILLZONES.map((x) => (
          <ToggleRow key={x.id} label={x.label} hint={`${x.start}–${x.end} NY`} value={s.killzonesOn.includes(x.id)} onChange={() => updateSettings((st) => ({ ...st, killzonesOn: toggleIn(st.killzonesOn, x.id) }))} />
        ))}
      </Card>

      <Card i={6}>
        <H>{S.widgets}</H>
        <Sub>{Platform.OS === 'ios' ? S.widgetsIos : Platform.OS === 'web' ? S.widgetsWeb : S.widgetsAndroid}</Sub>
      </Card>

      <Card i={7}>
        <H>{S.about}</H>
        <Sub>{S.aboutSessions}</Sub>
        <Sub style={{ marginTop: 8 }}>{S.aboutCal}</Sub>
        <Text style={{ color: th.sub, fontSize: 13, fontWeight: '700', marginTop: 12 }}>
          {APP_NAME} v{APP_VERSION} · {PUBLISHER}
        </Text>
        <Pressable onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`${APP_NAME} v${APP_VERSION}`)}`)} hitSlop={6}>
          <Text style={{ color: th.accent, fontSize: 13, marginTop: 4 }}>{CONTACT_EMAIL}</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL(S.privacyUrl)} hitSlop={6} accessibilityRole="link">
          <Text style={{ color: th.accent, fontSize: 13, marginTop: 8 }}>{S.privacy}</Text>
        </Pressable>
        {Platform.OS === 'web' && (
          <Pressable onPress={() => Linking.openURL(RELEASES_URL)} hitSlop={6} accessibilityRole="link">
            <Text style={{ color: th.accent, fontSize: 13, marginTop: 8 }}>{S.getApp}</Text>
          </Pressable>
        )}
      </Card>
    </ScrollView>
  );
}
