/**
 * Small monochrome line icons drawn with Views (no emoji, no icon font, no extra dependency).
 * They take the theme's text colour unless a colour is given, so they match every theme.
 */
import React from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from './theme';

export type IconName = 'bellOff' | 'clock' | 'alert' | 'check' | 'globe' | 'play' | 'stop';

export function Icon({ name, size = 16, color, style }: { name: IconName; size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const c = color ?? t.text;
  const s = size;
  const w = Math.max(1.5, s / 10); // stroke width
  const box: ViewStyle = { width: s, height: s };

  switch (name) {
    case 'bellOff':
      return (
        <View style={[box, style]}>
          {/* bell body: rounded dome */}
          <View style={{ position: 'absolute', left: s * 0.2, top: s * 0.12, width: s * 0.6, height: s * 0.62, borderWidth: w, borderColor: c, borderTopLeftRadius: s * 0.32, borderTopRightRadius: s * 0.32, borderBottomWidth: 0 }} />
          {/* rim */}
          <View style={{ position: 'absolute', left: s * 0.1, top: s * 0.72, width: s * 0.8, height: w, backgroundColor: c, borderRadius: w }} />
          {/* clapper */}
          <View style={{ position: 'absolute', left: s * 0.42, top: s * 0.8, width: s * 0.16, height: s * 0.12, borderBottomLeftRadius: s * 0.1, borderBottomRightRadius: s * 0.1, backgroundColor: c }} />
          {/* slash */}
          <View style={{ position: 'absolute', left: -s * 0.04, top: s * 0.47, width: s * 1.08, height: w, backgroundColor: c, borderRadius: w, transform: [{ rotate: '45deg' }] }} />
        </View>
      );
    case 'clock':
      return (
        <View style={[box, style]}>
          <View style={{ position: 'absolute', left: 0, top: 0, width: s, height: s, borderRadius: s / 2, borderWidth: w, borderColor: c }} />
          {/* hour hand (up) */}
          <View style={{ position: 'absolute', left: s / 2 - w / 2, top: s * 0.24, width: w, height: s * 0.28, backgroundColor: c, borderRadius: w }} />
          {/* minute hand (right) */}
          <View style={{ position: 'absolute', left: s / 2 - w / 2, top: s / 2 - w / 2, width: s * 0.26, height: w, backgroundColor: c, borderRadius: w }} />
        </View>
      );
    case 'alert':
      return (
        <View style={[box, { alignItems: 'center' }, style]}>
          {/* filled triangle (border trick) with the "!" cut out in the background colour */}
          <View style={{ width: 0, height: 0, borderLeftWidth: s / 2, borderRightWidth: s / 2, borderBottomWidth: s * 0.9, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: c, marginTop: s * 0.05 }} />
          <View style={{ position: 'absolute', top: s * 0.34, width: w, height: s * 0.3, backgroundColor: t.bg, borderRadius: w }} />
          <View style={{ position: 'absolute', top: s * 0.7, width: w, height: w, backgroundColor: t.bg, borderRadius: w }} />
        </View>
      );
    case 'check':
      return (
        <View style={[box, style]}>
          <View style={{ position: 'absolute', left: s * 0.12, top: s * 0.55, width: s * 0.34, height: w, backgroundColor: c, borderRadius: w, transform: [{ rotate: '45deg' }] }} />
          <View style={{ position: 'absolute', left: s * 0.3, top: s * 0.45, width: s * 0.62, height: w, backgroundColor: c, borderRadius: w, transform: [{ rotate: '-50deg' }] }} />
        </View>
      );
    case 'play':
      return (
        <View style={[box, { justifyContent: 'center', alignItems: 'center' }, style]}>
          <View style={{ width: 0, height: 0, borderTopWidth: s * 0.36, borderBottomWidth: s * 0.36, borderLeftWidth: s * 0.62, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: c, marginLeft: s * 0.12 }} />
        </View>
      );
    case 'stop':
      return (
        <View style={[box, { justifyContent: 'center', alignItems: 'center' }, style]}>
          <View style={{ width: s * 0.62, height: s * 0.62, borderRadius: s * 0.08, backgroundColor: c }} />
        </View>
      );
    case 'globe':
      return (
        <View style={[box, style]}>
          <View style={{ position: 'absolute', left: 0, top: 0, width: s, height: s, borderRadius: s / 2, borderWidth: w, borderColor: c }} />
          <View style={{ position: 'absolute', left: s * 0.3, top: 0, width: s * 0.4, height: s, borderRadius: s / 2, borderWidth: w, borderColor: c }} />
          <View style={{ position: 'absolute', left: 0, top: s / 2 - w / 2, width: s, height: w, backgroundColor: c }} />
        </View>
      );
  }
}

/** Market tag for holidays (US / UK / global) instead of flag emoji. */
export function MarketTag({ market }: { market: string }) {
  const t = useTheme();
  if (market !== 'US' && market !== 'UK') return <Icon name="globe" size={13} color={t.sub} style={{ marginRight: 6 }} />;
  return (
    <View style={{ borderWidth: 1, borderColor: t.sub, borderRadius: 4, paddingHorizontal: 4, marginRight: 6 }}>
      <Text style={{ color: t.sub, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 }}>{market}</Text>
    </View>
  );
}

/** Icon + text on one line. */
export function IconLine({ name, color, children, size = 15 }: { name: IconName; color?: string; children: React.ReactNode; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
      <Icon name={name} size={size} color={color} style={{ marginRight: 8 }} />
      {children}
    </View>
  );
}
