import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Bridge, hasNative, isWeb, type SoundInfo } from '../../../modules/session-bridge';
import { KILLZONES, SESSIONS, fmtTime, type NewsFilter } from '../../engine';
import { setState, updateSettings, useStore } from '../../state/store';
import { muteToday, refresh, testAlarm, unmute } from '../../state/orchestrator';
import { useT } from '../../i18n';
import { Button, Card, Chip, H, OffsetChips, Sub, TimeStepper, ToggleRow } from '../components';
import { useTheme } from '../theme';
import { Icon } from '../Icon';
import { showDialog } from '../dialog';

export function AlarmsScreen() {
  const T = useT();
  const A = T.alarms;
  const C = useTheme();
  const s = useStore((x) => x.settings);
  const caps = useStore((x) => x.caps);
  const lastPlan = useStore((x) => x.lastPlan);
  const sounds = useStore((x) => x.sounds);
  const [playing, setPlaying] = useState<string | null>(null);

  const loadSounds = () => Bridge.listSounds().then((l) => setState({ sounds: l }));
  useEffect(() => {
    loadSounds();
    return () => {
      Bridge.stopPreview();
    };
  }, []);

  const set = (fn: (a: typeof s.alarms) => typeof s.alarms) => updateSettings((x) => ({ ...x, alarms: fn(x.alarms) }));
  const toggleIn = (arr: string[], id: string) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);

  const preview = async (id: string) => {
    if (playing === id) {
      await Bridge.stopPreview();
      setPlaying(null);
      return;
    }
    setPlaying(id);
    await Bridge.previewSound(id).catch(() => undefined);
    setTimeout(() => setPlaying((p) => (p === id ? null : p)), 6000);
  };

  const addSound = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true, multiple: false });
    if (r.canceled || !r.assets?.[0]) return;
    const a = r.assets[0];
    try {
      const info = await Bridge.importSound(a.uri, a.name ?? 'Custom');
      await loadSounds();
      set((al) => ({ ...al, sound: info.id }));
    } catch (e) {
      showDialog(A.addFail, e instanceof Error ? e.message : String(e));
    }
  };

  const removeSound = (snd: SoundInfo) =>
    showDialog(A.delTitle, A.delBody(snd.name), [
      { text: A.cancel, style: 'cancel' },
      {
        text: A.del,
        style: 'destructive',
        onPress: async () => {
          await Bridge.deleteSound(snd.id);
          if (s.alarms.sound === snd.id) set((al) => ({ ...al, sound: 'chime' }));
          loadSounds();
        },
      },
    ]);

  const now = Date.now();
  const muted = s.mutedUntil > now;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Card i={0}>
        <ToggleRow label={A.master} hint={A.masterHint} value={s.alarms.enabled} onChange={(v) => set((a) => ({ ...a, enabled: v }))} />
        {muted ? <Button kind="ghost" label={A.unmute(fmtTime('device', s.mutedUntil, s.use24h))} onPress={unmute} /> : <Button kind="ghost" icon="bellOff" label={A.mute} onPress={muteToday} />}
        <Button label={A.test}
          onPress={async () => {
            await testAlarm();
            showDialog(A.testSetTitle, isWeb ? A.testSetBodyWeb : A.testSetBody);
          }} />
        {lastPlan && (
          <Sub style={{ marginTop: 8 }}>
            {lastPlan.error ? A.planErr(lastPlan.error) : A.planned(lastPlan.count, lastPlan.backend)}
          </Sub>
        )}
      </Card>

      <Card i={1}>
        <H>{A.perms}</H>
        {isWeb ? <Sub>{A.webNote}</Sub> : !hasNative && <Sub style={{ color: C.warn }}>{A.expoGo}</Sub>}
        <Perm
          label={A.notifications}
          ok={caps?.notifications === 'granted'}
          hint={isWeb && caps?.notifications === 'denied' ? A.webDenied : undefined}
          onFix={() => (caps?.notifications === 'denied' && !isWeb ? Bridge.openSettings('notifications') : Bridge.requestPermissions().then((c) => { setState({ caps: c }); refresh('settings'); }))}
        />
        {caps?.platform === 'ios' && (
          <Perm
            label={caps.alarmKit ? A.alarmKit : A.alarmKitNa}
            ok={caps.alarmKitAuthorized}
            na={!caps.alarmKit}
            hint={caps.alarmKit ? undefined : A.alarmKitHint}
            onFix={() => Bridge.requestPermissions().then((c) => { setState({ caps: c }); refresh('settings'); })}
          />
        )}
        {caps?.platform === 'ios' && <Perm label={A.liveActivities} ok={caps.liveActivities} onFix={() => Bridge.openSettings('app')} />}
        {caps?.platform === 'android' && <Perm label={A.exact} ok={caps.exactAlarms} onFix={() => Bridge.openSettings('exactAlarm')} />}
        {caps?.platform === 'android' && <Perm label={A.fullScreen} ok={caps.fullScreenIntent} onFix={() => Bridge.openSettings('fullScreen')} />}
      </Card>

      <Card i={2}>
        <H right={isWeb ? undefined : <Pressable onPress={addSound}><Text style={{ color: C.accent, fontWeight: '700' }}>{A.addSound}</Text></Pressable>}>{A.sound}</H>
        {sounds.map((snd) => (
          <Pressable key={snd.id} onPress={() => set((a) => ({ ...a, sound: snd.id }))} onLongPress={() => !snd.builtin && removeSound(snd)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9 }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: s.alarms.sound === snd.id ? C.accent : C.dim, alignItems: 'center', justifyContent: 'center' }}>
              {s.alarms.sound === snd.id && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.accent }} />}
            </View>
            <Text style={{ color: C.text, fontSize: 15, marginLeft: 12, flex: 1 }}>
              {snd.name}
              {!snd.builtin ? A.custom : ''}
            </Text>
            <Pressable onPress={() => preview(snd.id)} hitSlop={8}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Icon name={playing === snd.id ? 'stop' : 'play'} size={11} color={C.accent} style={{ marginRight: 5 }} />
                <Text style={{ color: C.accent, fontSize: 14, fontWeight: '700' }}>{playing === snd.id ? A.stop : A.play}</Text>
              </View>
            </Pressable>
          </Pressable>
        ))}
        <Sub style={{ marginTop: 4 }}>{isWeb ? A.soundHintWeb : A.soundHint}</Sub>
      </Card>

      <Card i={3}>
        <H>{A.sessions}</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {SESSIONS.map((x) => (
            <Chip key={x.id} label={x.label} color={x.color} on={s.alarms.sessionTargets.includes(x.id)} onPress={() => set((a) => ({ ...a, sessionTargets: toggleIn(a.sessionTargets, x.id) }))} />
          ))}
        </View>
        <Sub style={{ marginTop: 10 }}>{A.howEarly}</Sub>
        <OffsetChips value={s.alarms.sessionOffsets} onChange={(v) => set((a) => ({ ...a, sessionOffsets: v }))} />
      </Card>

      <Card i={4}>
        <H>{A.killzones}</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {KILLZONES.filter((k) => s.killzonesOn.includes(k.id)).map((x) => (
            <Chip key={x.id} label={x.label} color={x.color} on={s.alarms.killzoneTargets.includes(x.id)} onPress={() => set((a) => ({ ...a, killzoneTargets: toggleIn(a.killzoneTargets, x.id) }))} />
          ))}
        </View>
        <Sub style={{ marginTop: 10 }}>{A.howEarly}</Sub>
        <OffsetChips value={s.alarms.killzoneOffsets} onChange={(v) => set((a) => ({ ...a, killzoneOffsets: v }))} />
      </Card>

      <Card i={5}>
        <H>{A.news}</H>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['off', 'high', 'high+medium'] as NewsFilter[]).map((f) => (
            <Chip key={f} label={f === 'off' ? A.off : f === 'high' ? A.high : A.highMed} on={s.alarms.news === f} onPress={() => set((a) => ({ ...a, news: f }))} />
          ))}
        </View>
        <Sub style={{ marginTop: 10 }}>{A.howEarly}</Sub>
        <OffsetChips value={s.alarms.newsOffsets} onChange={(v) => set((a) => ({ ...a, newsOffsets: v }))} />
      </Card>

      <Card i={6}>
        <ToggleRow label={A.weekend} hint={A.weekendHint} value={s.weekendWarning.enabled} onChange={(v) => updateSettings((x) => ({ ...x, weekendWarning: { ...x.weekendWarning, enabled: v } }))} />
        {s.weekendWarning.enabled && <OffsetChips choices={[120, 60, 30, 15, 5]} value={s.weekendWarning.minutes} onChange={(v) => updateSettings((x) => ({ ...x, weekendWarning: { ...x.weekendWarning, minutes: v } }))} />}
      </Card>

      <Card i={7}>
        <ToggleRow label={A.quiet} hint={A.quietHint} value={s.quietHours.enabled} onChange={(v) => updateSettings((x) => ({ ...x, quietHours: { ...x.quietHours, enabled: v } }))} />
        {s.quietHours.enabled && (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
            <View>
              <Sub>{A.start}</Sub>
              <TimeStepper value={s.quietHours.start} onChange={(v) => updateSettings((x) => ({ ...x, quietHours: { ...x.quietHours, start: v } }))} />
            </View>
            <View>
              <Sub>{A.end}</Sub>
              <TimeStepper value={s.quietHours.end} onChange={(v) => updateSettings((x) => ({ ...x, quietHours: { ...x.quietHours, end: v } }))} />
            </View>
          </View>
        )}
      </Card>

      <Card i={8}>
        <ToggleRow label={A.brief} hint={A.briefHint} value={s.brief.enabled} onChange={(v) => updateSettings((x) => ({ ...x, brief: { ...x.brief, enabled: v } }))} />
        {s.brief.enabled && (
          <View style={{ alignItems: 'flex-start', marginTop: 4 }}>
            <TimeStepper value={s.brief.time} onChange={(v) => updateSettings((x) => ({ ...x, brief: { ...x.brief, time: v } }))} />
          </View>
        )}
        <ToggleRow label={A.dst} hint={A.dstHint} value={s.dstNotice} onChange={(v) => updateSettings((x) => ({ ...x, dstNotice: v }))} />
        <ToggleRow label={A.conflict} hint={A.conflictHint} value={s.conflictWarn} onChange={(v) => updateSettings((x) => ({ ...x, conflictWarn: v }))} />
        {!isWeb && <ToggleRow label={caps?.platform === 'android' ? A.liveAndroid : A.liveIos} hint={A.liveHint} value={s.liveActivity} onChange={(v) => updateSettings((x) => ({ ...x, liveActivity: v }))} />}
      </Card>
    </ScrollView>
  );
}

function Perm({ label, ok, onFix, na, hint }: { label: string; ok: boolean; onFix: () => void; na?: boolean; hint?: string }) {
  const A = useT().alarms;
  const C = useTheme();
  return (
    <View style={{ paddingVertical: 7 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ color: C.text, fontSize: 15, flex: 1 }}>{label}</Text>
        {na ? (
          <Text style={{ color: C.dim, fontWeight: '700' }}>{A.na}</Text>
        ) : ok ? (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Icon name="check" size={14} color={C.accent} style={{ marginRight: 4 }} />
            <Text style={{ color: C.accent, fontWeight: '700' }}>{A.on}</Text>
          </View>
        ) : (
          <Pressable onPress={onFix} hitSlop={8}>
            <Text style={{ color: C.warn, fontWeight: '700' }}>{A.fix}</Text>
          </Pressable>
        )}
      </View>
      {hint ? <Text style={{ color: C.dim, fontSize: 12, marginTop: 2 }}>{hint}</Text> : null}
    </View>
  );
}
