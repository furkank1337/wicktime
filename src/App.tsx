import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Image, Linking, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bridge, isWeb } from '../modules/session-bridge';
import { getState, hydrate, setState, subscribe, useStore } from './state/store';
import { consumePendingAction, muteToday, refresh } from './state/orchestrator';
import { registerBackgroundRefresh } from './state/background';
import { useT } from './i18n';
import { TodayScreen } from './ui/screens/TodayScreen';
import { CalendarScreen } from './ui/screens/CalendarScreen';
import { WeekScreen } from './ui/screens/WeekScreen';
import { AlarmsScreen } from './ui/screens/AlarmsScreen';
import { SettingsScreen } from './ui/screens/SettingsScreen';
import { DownloadScreen } from './ui/screens/DownloadScreen';
import { useLayout } from './ui/layout';
import { Logo } from './ui/Logo';
import { Intro, INTRO_CONTENT_DELAY } from './ui/Intro';
import { EASE_OUT, MotionContext, Skeleton, isReduceMotion } from './ui/motion';
import { THEMES, useTheme, type Theme } from './ui/theme';
import { DialogHost } from './ui/dialog';
import { WebAlarm } from './ui/WebAlarm';

/** react-native-web keeps an image's intrinsic size unless width/height are given. */
const FILL = { width: '100%', height: '100%' } as const;

type Tab = 'today' | 'calendar' | 'week' | 'alarms' | 'settings' | 'download';
/** Bottom tab bar / top navigation. "download" (web) sits apart on the right of the desktop bar. */
const TABS: Exclude<Tab, 'download'>[] = ['today', 'calendar', 'week', 'alarms', 'settings'];
const ORDER: Tab[] = [...TABS, 'download'];
const IND_W = 28;

async function handleUrl(url: string | null) {
  if (!url) return;
  if (url.includes('mute-today')) {
    Bridge.consumePendingAction(); // the iOS control also left a note – don't mute twice
    await muteToday();
  }
}

function useBoot() {
  useEffect(() => {
    hydrate();
    (async () => {
      const first = !getState().settings.onboarded;
      if (first) {
        // Browsers only show the notification prompt after a tap, so the web build asks from the Alarms screen.
        const c = isWeb ? await Bridge.getCapabilities() : await Bridge.requestPermissions();
        setState({ caps: c, settings: { ...getState().settings, onboarded: true } });
      }
      const handled = await consumePendingAction();
      const initial = await Linking.getInitialURL();
      if (initial) await handleUrl(initial);
      if (!handled && !initial) await refresh('launch');
      registerBackgroundRefresh();
    })();

    const sub = AppState.addEventListener('change', async (st) => {
      if (st !== 'active') return;
      if (!(await consumePendingAction())) await refresh('foreground');
    });
    const link = Linking.addEventListener('url', (e) => handleUrl(e.url));
    // A browser tab can stay open for days: roll the alarm window forward like the native background task does.
    const roll = isWeb ? setInterval(() => refresh('background'), 30 * 60_000) : null;
    if (isWeb && typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof location !== 'undefined' && location.protocol === 'https:') {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }

    // Settings changes → replan (debounced; taps on chips arrive in bursts).
    let prev = getState().settings;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsub = subscribe(() => {
      const cur = getState().settings;
      if (cur === prev) return;
      prev = cur;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => refresh('settings'), 700);
    });
    return () => {
      sub.remove();
      link.remove();
      if (roll) clearInterval(roll);
      unsub();
      if (timer) clearTimeout(timer);
    };
  }, []);
}

/** Gradient-mesh background; on a theme change the previous mesh dissolves over the new one. */
function Backdrop({ t }: { t: Theme }) {
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const [prev, setPrev] = useState<Theme | null>(null);
  const last = useRef(t);
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (last.current.id === t.id) return;
    const old = last.current;
    last.current = t;
    if (isReduceMotion()) return;
    setPrev(old);
    fade.setValue(1);
    Animated.timing(fade, { toValue: 0, duration: 520, easing: EASE_OUT, useNativeDriver: true }).start(({ finished }) => finished && setPrev(null));
    SystemUI.setBackgroundColorAsync(t.bg).catch(() => undefined);
  }, [t, fade]);
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(t.bg).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: t.bg }]} />
      <Image source={landscape ? t.meshWide : t.mesh} style={[StyleSheet.absoluteFill, FILL]} resizeMode="cover" />
      {prev && (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]} pointerEvents="none">
          <View style={[StyleSheet.absoluteFill, { backgroundColor: prev.bg }]} />
          <Image source={landscape ? prev.meshWide : prev.mesh} style={[StyleSheet.absoluteFill, FILL]} resizeMode="cover" />
        </Animated.View>
      )}
    </>
  );
}

function Screen({ tab }: { tab: Tab }) {
  switch (tab) {
    case 'today':
      return <TodayScreen />;
    case 'calendar':
      return <CalendarScreen />;
    case 'week':
      return <WeekScreen />;
    case 'alarms':
      return <AlarmsScreen />;
    case 'download':
      return <DownloadScreen />;
    default:
      return <SettingsScreen />;
  }
}

function Shell() {
  useBoot();
  const insets = useSafeAreaInsets();
  const ready = useStore((s) => s.ready);
  const theme = useStore((s) => s.settings.theme);
  const lang = useStore((s) => s.settings.language);
  const t = useTheme();
  const T = useT();
  const [tab, setTab] = useState<Tab>('today');
  const [intro, setIntro] = useState(true);
  const [skeleton, setSkeleton] = useState(0);
  const [motion, setMotion] = useState({ baseDelay: isReduceMotion() ? 0 : INTRO_CONTENT_DELAY, epoch: 0 });

  // Screen enter: slide from the side we're moving towards (glass dashboard reference).
  const enter = useRef(new Animated.Value(1)).current;
  const dir = useRef(1);
  const [barW, setBarW] = useState(0);
  const ind = useRef(new Animated.Value(0)).current;
  const idx = Math.max(0, TABS.indexOf(tab as (typeof TABS)[number]));
  const { wide } = useLayout();

  useEffect(() => {
    if (barW <= 0) return;
    const x = (barW / TABS.length) * idx + (barW / TABS.length - IND_W) / 2;
    if (isReduceMotion()) ind.setValue(x);
    else Animated.spring(ind, { toValue: x, damping: 18, stiffness: 190, mass: 0.8, useNativeDriver: true }).start();
  }, [idx, barW, ind]);

  // Theme / language change: replay entrances so the new look "settles in" instead of snapping.
  const firstLook = useRef(true);
  useEffect(() => {
    if (firstLook.current) {
      firstLook.current = false;
      return;
    }
    setMotion((m) => ({ baseDelay: 60, epoch: m.epoch + 1 }));
  }, [theme, lang]);

  const go = (next: Tab) => {
    if (next === tab) return;
    dir.current = ORDER.indexOf(next) > ORDER.indexOf(tab) ? 1 : -1;
    setTab(next);
    if (isReduceMotion()) return;
    setMotion((m) => ({ baseDelay: 140, epoch: m.epoch + 1 }));
    setSkeleton((n) => n + 1);
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 380, easing: EASE_OUT, useNativeDriver: true }).start();
  };

  return (
    <View style={[st.root, { paddingTop: insets.top }]}>
      <Backdrop t={t} />
      <StatusBar style={t.statusBar} />
      {wide && <TopNav tab={tab} go={go} />}
      <View style={[st.column, wide && st.columnWide]}>
        <MotionContext.Provider value={motion}>
          <Animated.View
            style={{
              flex: 1,
              opacity: enter.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0.9, 1] }),
              transform: [{ translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [28 * dir.current, 0] }) }],
            }}
          >
            {ready ? <Screen key={tab} tab={tab} /> : null}
          </Animated.View>
          <Skeleton trigger={skeleton} />
        </MotionContext.Provider>
        {!wide && (
          <View style={[st.tabs, { paddingBottom: Math.max(insets.bottom, 8), backgroundColor: t.tabBar, borderTopColor: t.border }]}>
            <View style={st.tabRow} onLayout={(e) => setBarW(e.nativeEvent.layout.width)}>
              {barW > 0 && <Animated.View style={[st.ind, { backgroundColor: t.accent, transform: [{ translateX: ind }] }]} />}
              {TABS.map((id) => (
                <Pressable key={id} onPress={() => go(id)} style={st.tab} hitSlop={4} accessibilityRole="tab" accessibilityState={{ selected: tab === id }}>
                  <Text style={[st.label, { color: tab === id ? t.text : t.sub }]} numberOfLines={1}>
                    {T.tabs[id]}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </View>
      {isWeb && <WebAlarm />}
      {intro && <Intro onDone={() => setIntro(false)} />}
      <DialogHost />
    </View>
  );
}

function TopNav({ tab, go }: { tab: Tab; go: (t: Tab) => void }) {
  const t = useTheme();
  const T = useT();
  return (
    <View style={[st.top, { backgroundColor: t.tabBar, borderBottomColor: t.border }]}>
      <View style={st.topInner}>
        <Pressable onPress={() => go('today')} style={st.brand} accessibilityRole="link" accessibilityLabel="Wicktime">
          <Logo size={26} now={t.now} />
          <Text style={[st.brandText, { color: t.text }]}>WICKTIME</Text>
        </Pressable>
        <View style={st.topTabs} accessibilityRole="tablist">
          {TABS.map((id) => (
            <NavButton key={id} label={T.tabs[id]} active={tab === id} onPress={() => go(id)} />
          ))}
        </View>
        <NavButton label={T.download.nav} active={tab === 'download'} onPress={() => go('download')} outline />
      </View>
    </View>
  );
}

function NavButton({ label, active, onPress, outline }: { label: string; active: boolean; onPress: () => void; outline?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      style={(state) => {
        // react-native-web also reports hover and keyboard focus
        const { pressed, hovered, focused } = state as { pressed: boolean; hovered?: boolean; focused?: boolean };
        return [
          st.navBtn,
          { borderColor: active ? t.accent : outline ? t.accent : 'transparent', backgroundColor: active ? t.accent : hovered ? t.cardHi : 'transparent' },
          focused && !active && { borderColor: t.text },
          pressed && { opacity: 0.85 },
        ];
      }}
    >
      <Text style={[st.navText, { color: active ? t.onAccent : outline ? t.accent : t.text }]}>{label}</Text>
    </Pressable>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Shell />
    </SafeAreaProvider>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEMES.dark.bg },
  // Phone-first layout; in a desktop browser it stays a readable column over the full-width backdrop.
  column: { flex: 1, width: '100%', maxWidth: isWeb ? 560 : undefined, alignSelf: 'center' },
  columnWide: { maxWidth: '100%' },
  top: { borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: 28 },
  topInner: { width: '100%', maxWidth: 1440, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', height: 64, gap: 24 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandText: { fontSize: 17, fontWeight: '800', letterSpacing: 3 },
  topTabs: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  navBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5 },
  navText: { fontSize: 14, fontWeight: '700' },
  tabs: { borderTopWidth: StyleSheet.hairlineWidth },
  tabRow: { flexDirection: 'row', paddingTop: 12 },
  tab: { flex: 1, alignItems: 'center' },
  ind: { position: 'absolute', top: 0, left: 0, width: IND_W, height: 3, borderRadius: 2 },
  label: { fontSize: 13, fontWeight: '700', paddingBottom: 4 },
});
