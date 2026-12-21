import React from 'react';
import { View } from 'react-native';
import { SESSIONS } from '../engine';

/** The app icon drawn with Views: four staggered session bars and the "now" line (same geometry as the intro). */
const BARS = [
  { a: 0.1, b: 0.52 },
  { a: 0.24, b: 0.66 },
  { a: 0.4, b: 0.82 },
  { a: 0.55, b: 0.92 },
];

export function Logo({ size = 28, now = '#FFFFFF' }: { size?: number; now?: string }) {
  const row = size / 4;
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {BARS.map((b, i) => (
        <View
          key={i}
          style={{ position: 'absolute', left: b.a * size, top: i * row + row * 0.19, width: (b.b - b.a) * size, height: row * 0.62, borderRadius: size, backgroundColor: SESSIONS[i].color }}
        />
      ))}
      <View style={{ position: 'absolute', left: 0.7 * size - 1, top: -2, width: 2, height: size + 4, borderRadius: 1, backgroundColor: now }} />
    </View>
  );
}
