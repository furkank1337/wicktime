import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { offsetLabel, useT } from '../i18n';
import { Appear } from './motion';
import { Icon, type IconName } from './Icon';
import { useStyles, useTheme, type Theme } from './theme';

export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(Date.now());
      t = setTimeout(tick, intervalMs - (Date.now() % intervalMs));
    };
    t = setTimeout(tick, intervalMs - (Date.now() % intervalMs));
    return () => clearTimeout(t);
  }, [intervalMs]);
  return now;
}

const styles = (t: Theme) =>
  ({
    card: { backgroundColor: t.card, borderRadius: 18, padding: 14, marginBottom: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: t.border },
    hRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
    h: { color: t.text, fontSize: 16, fontWeight: '700', flexShrink: 1 },
    sub: { color: t.sub, fontSize: 13, lineHeight: 18 },
    row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
    rowLabel: { color: t.text, fontSize: 15 },
    hint: { color: t.dim, fontSize: 12, marginTop: 2, lineHeight: 16 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6, marginBottom: 4 },
    chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: t.border, backgroundColor: t.cardHi },
    chipText: { color: t.text, fontSize: 13, fontWeight: '600' },
    btn: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: 14, alignItems: 'center', marginTop: 8 },
    btnGhost: { borderWidth: 1, borderColor: t.border, backgroundColor: t.cardHi },
    btnText: { fontSize: 15, fontWeight: '700' },
    stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    stepBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: t.cardHi, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' },
    stepTxt: { color: t.text, fontSize: 20, fontWeight: '700', lineHeight: 22 },
    stepVal: { color: t.text, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'], minWidth: 54, textAlign: 'center' },
  }) as const;

export function useBaseStyles() {
  return useStyles(styles);
}

/** Frosted glass card. Pass `i` to make it rise in with the screen's stagger. */
/** `span="full"`: takes a whole row in the desktop layout; `weight`: relative height for column balancing (see Page). */
export function Card({ children, style, i }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; i?: number; span?: 'full'; weight?: number }) {
  const s = useBaseStyles();
  const body = <View style={[s.card, style]}>{children}</View>;
  return i === undefined ? body : <Appear i={i}>{body}</Appear>;
}

export function H({ children, right, icon, iconColor }: { children: React.ReactNode; right?: React.ReactNode; icon?: IconName; iconColor?: string }) {
  const s = useBaseStyles();
  return (
    <View style={s.hRow}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
        {icon && <Icon name={icon} size={16} color={iconColor} style={{ marginRight: 8 }} />}
        <Text style={s.h}>{children}</Text>
      </View>
      {right}
    </View>
  );
}

export function Sub({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const s = useBaseStyles();
  return <Text style={[s.sub, style]}>{children}</Text>;
}

export function ToggleRow({ label, hint, value, onChange, disabled }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const s = useBaseStyles();
  const t = useTheme();
  return (
    <View style={[s.row, disabled && { opacity: 0.4 }]}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={s.rowLabel}>{label}</Text>
        {hint ? <Text style={s.hint}>{hint}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: t.accent, false: t.dark ? '#3a3a3a' : '#CBD5E1' }} thumbColor={t.id === 'black' && value ? '#000' : '#fff'} />
    </View>
  );
}

export function Chip({ label, on, onPress, color }: { label: string; on: boolean; onPress: () => void; color?: string }) {
  const s = useBaseStyles();
  const t = useTheme();
  const bg = color ?? t.accent;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.chip, on && { backgroundColor: bg, borderColor: bg }, pressed && { transform: [{ scale: 0.96 }] }]} hitSlop={4}>
      <Text style={[s.chipText, on && { color: color ? '#0B1220' : t.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

export function OffsetChips({ value, onChange, choices = [60, 30, 15, 5, 1, 0] }: { value: number[]; onChange: (v: number[]) => void; choices?: number[] }) {
  const s = useBaseStyles();
  const t = useT();
  return (
    <View style={s.chips}>
      {choices.map((c) => (
        <Chip key={c} label={offsetLabel(c, t)} on={value.includes(c)} onPress={() => onChange(value.includes(c) ? value.filter((x) => x !== c) : [...value, c].sort((a, b) => b - a))} />
      ))}
    </View>
  );
}

export function Button({ label, onPress, kind = 'primary', disabled, icon }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; icon?: IconName }) {
  const s = useBaseStyles();
  const t = useTheme();
  const bg = kind === 'primary' ? t.accent : kind === 'danger' ? t.danger : undefined;
  const fg = kind === 'ghost' ? t.text : kind === 'primary' ? t.onAccent : '#fff';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, bg ? { backgroundColor: bg } : s.btnGhost, { opacity: disabled ? 0.4 : 1 }, pressed && { transform: [{ scale: 0.98 }], opacity: 0.85 }]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {icon && <Icon name={icon} size={15} color={fg} style={{ marginRight: 8 }} />}
        <Text style={[s.btnText, { color: fg }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

/** HH:MM with −/+ 15 min steps. */
export function TimeStepper({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const s = useBaseStyles();
  const step = (d: number) => {
    const [h, m] = value.split(':').map(Number);
    const x = (((h * 60 + m + d) % 1440) + 1440) % 1440;
    onChange(`${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`);
  };
  return (
    <View style={s.stepper}>
      <Pressable onPress={() => step(-15)} style={s.stepBtn} hitSlop={6}>
        <Text style={s.stepTxt}>−</Text>
      </Pressable>
      <Text style={s.stepVal}>{value}</Text>
      <Pressable onPress={() => step(15)} style={s.stepBtn} hitSlop={6}>
        <Text style={s.stepTxt}>+</Text>
      </Pressable>
    </View>
  );
}

export function Dot({ color, size = 8 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}
