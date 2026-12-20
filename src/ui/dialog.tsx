import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from './theme';

export type DialogButton = { text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void };
type Dialog = { title: string; body?: string; buttons: DialogButton[] };

let current: Dialog | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/**
 * Alert.alert on phones; an in-app modal in the browser (react-native-web's Alert does nothing,
 * which silently skipped consent dialogs on the web build).
 */
export function showDialog(title: string, body?: string, buttons: DialogButton[] = [{ text: 'OK' }]): void {
  if (Platform.OS !== 'web') {
    Alert.alert(title, body, buttons);
    return;
  }
  current = { title, body, buttons };
  emit();
}

function close(b?: DialogButton) {
  current = null;
  emit();
  b?.onPress?.();
}

/** Mount once near the root (web only renders something). */
export function DialogHost() {
  const t = useTheme();
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && current) close(current.buttons.find((b) => b.style === 'cancel'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  if (!current) return null;
  const d = current;
  return (
    <View style={[StyleSheet.absoluteFill, st.scrim]} accessibilityViewIsModal>
      <View style={[st.box, { backgroundColor: t.cardHi, borderColor: t.border }]} accessibilityRole="alert">
        <Text style={[st.title, { color: t.text }]}>{d.title}</Text>
        {d.body ? (
          <ScrollView style={{ maxHeight: 360 }}>
            <Text style={[st.body, { color: t.sub }]}>{d.body}</Text>
          </ScrollView>
        ) : null}
        <View style={st.row}>
          {d.buttons.map((b, i) => {
            const primary = b.style !== 'cancel' && i === d.buttons.length - 1;
            return (
              <Pressable
                key={b.text}
                onPress={() => close(b)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  st.btn,
                  primary ? { backgroundColor: b.style === 'destructive' ? t.danger : t.accent, borderColor: 'transparent' } : { borderColor: t.border },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Text style={{ color: primary ? t.onAccent : t.text, fontWeight: '700', fontSize: 15 }}>{b.text}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 100 },
  box: { width: '100%', maxWidth: 440, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 20 },
  title: { fontSize: 19, fontWeight: '800', marginBottom: 10 },
  body: { fontSize: 15, lineHeight: 22 },
  row: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 18, flexWrap: 'wrap' },
  btn: { paddingHorizontal: 18, paddingVertical: 11, borderRadius: 999, borderWidth: 1 },
});
