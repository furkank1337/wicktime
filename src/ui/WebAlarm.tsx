import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Bridge, type WebRing } from '../../modules/session-bridge';
import { useT } from '../i18n';
import { useTheme } from './theme';

/**
 * Browser build: the alarm screen (same layout as the Android full-screen alarm) and a banner for
 * plain notifications. Rendered only on web; the native apps use the OS alarm UI.
 */
export function WebAlarm() {
  const T = useT();
  const t = useTheme();
  const [ring, setRing] = useState<WebRing | null>(null);
  const [toast, setToast] = useState<WebRing | null>(null);
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () =>
      Bridge.onRing((r) => {
        if (!r) {
          setRing(null);
          return;
        }
        if (r.kind === 'alarm') {
          setRing(r);
          return;
        }
        setToast(r);
        if (hide.current) clearTimeout(hide.current);
        hide.current = setTimeout(() => setToast(null), 9000);
      }),
    [],
  );

  useEffect(() => {
    if (!ring || typeof document === 'undefined') return;
    const prev = document.title;
    document.title = `${ring.title} | Wicktime`;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') Bridge.stopRing();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.title = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [ring]);

  return (
    <>
      {toast && (
        <Pressable onPress={() => setToast(null)} style={[st.toast, { backgroundColor: t.cardHi, borderColor: t.border }]} accessibilityRole="alert">
          <Text style={{ color: t.text, fontWeight: '800', fontSize: 15 }}>{toast.title}</Text>
          {toast.body ? <Text style={{ color: t.sub, fontSize: 13, marginTop: 3 }}>{toast.body}</Text> : null}
        </Pressable>
      )}
      {ring && (
        <View style={[StyleSheet.absoluteFill, st.alarm]} accessibilityViewIsModal accessibilityRole="alert">
          <Text style={st.title}>{ring.title}</Text>
          {ring.body ? <Text style={st.body}>{ring.body}</Text> : null}
          <Pressable onPress={() => Bridge.stopRing()} style={({ pressed }) => [st.stop, pressed && { opacity: 0.85 }]} accessibilityRole="button">
            <Text style={st.stopText}>{T.alarms.stop}</Text>
          </Pressable>
        </View>
      )}
    </>
  );
}

const st = StyleSheet.create({
  toast: { position: 'absolute', top: 14, left: 14, right: 14, maxWidth: 520, alignSelf: 'center', marginHorizontal: 'auto', borderRadius: 16, borderWidth: 1, padding: 14, zIndex: 90 },
  alarm: { backgroundColor: '#0B1220', alignItems: 'center', justifyContent: 'center', padding: 32, zIndex: 95 },
  title: { color: '#FFFFFF', fontSize: 30, fontWeight: '700', textAlign: 'center' },
  body: { color: 'rgba(255,255,255,0.7)', fontSize: 17, textAlign: 'center', marginTop: 16 },
  stop: { marginTop: 40, backgroundColor: '#34D399', borderRadius: 40, paddingHorizontal: 48, paddingVertical: 18 },
  stopText: { color: '#0B1220', fontSize: 20, fontWeight: '700' },
});
