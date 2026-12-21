import React, { useEffect, useRef } from 'react';
import { Animated, Dimensions, Image, StyleSheet, View } from 'react-native';
import { SESSIONS } from '../engine';
import { EASE_IN_OUT, EASE_OUT, isReduceMotion } from './motion';
import { useTheme } from './theme';

/** react-native-web keeps an image's intrinsic size unless width/height are given. */
const FILL = { width: '100%', height: '100%' } as const;

/** Total length; App starts content entrances slightly before the end so the hand-off overlaps. */
export const INTRO_MS = 1650;
export const INTRO_CONTENT_DELAY = 1150;

const BARS = [
  { a: 0.1, b: 0.52 },
  { a: 0.24, b: 0.66 },
  { a: 0.4, b: 0.82 },
  { a: 0.55, b: 0.92 },
];

/**
 * Splash sequence (Flutter login reference): logo rises with a spring, its four session bars draw in one
 * after another, the "now" line drops, the wordmark slides out, then translucent session-colored bands
 * sweep diagonally across and the overlay dissolves into the app.
 */
export function Intro({ onDone }: { onDone: () => void }) {
  const t = useTheme();
  const { width: W, height: H } = Dimensions.get('window');
  const landscape = W > H;
  const rise = useRef(new Animated.Value(0)).current;
  const bars = useRef(BARS.map(() => new Animated.Value(0))).current;
  const line = useRef(new Animated.Value(0)).current;
  const word = useRef(new Animated.Value(0)).current;
  const sweep = useRef(SESSIONS.map(() => new Animated.Value(0))).current;
  const fadeLogo = useRef(new Animated.Value(1)).current;
  const fadeAll = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isReduceMotion()) {
      onDone();
      return;
    }
    const tm = (v: Animated.Value, to: number, duration: number, delay: number, easing = EASE_OUT) => Animated.timing(v, { toValue: to, duration, delay, easing, useNativeDriver: true });
    const anim = Animated.parallel([
      Animated.spring(rise, { toValue: 1, delay: 80, damping: 14, stiffness: 120, mass: 0.9, useNativeDriver: true }),
      ...bars.map((b, i) => tm(b, 1, 460, 220 + i * 70)),
      tm(line, 1, 320, 560),
      tm(word, 1, 380, 640),
      ...sweep.map((s, i) => tm(s, 1, 680, 780 + i * 60, EASE_IN_OUT)),
      tm(fadeLogo, 0, 240, 900),
      tm(fadeAll, 0, 400, 1240, EASE_IN_OUT),
    ]);
    anim.start(({ finished }) => finished && onDone());
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const LOGO = 96;
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fadeAll, zIndex: 50 }]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: t.bg }]} />
      <Image source={landscape ? t.meshWide : t.mesh} style={[StyleSheet.absoluteFill, FILL]} resizeMode="cover" />

      <Animated.View
        style={{
          position: 'absolute',
          top: H / 2 - LOGO / 2 - 20,
          left: 0,
          right: 0,
          alignItems: 'center',
          opacity: Animated.multiply(rise.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), fadeLogo),
          transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [90, 0] }) }, { scale: fadeLogo.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }],
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: LOGO, height: LOGO }}>
            {BARS.map((bar, i) => (
              <Animated.View
                key={i}
                style={{
                  position: 'absolute',
                  left: bar.a * LOGO,
                  top: i * (LOGO / 4) + LOGO / 4 * 0.19,
                  width: (bar.b - bar.a) * LOGO,
                  height: LOGO / 4 * 0.62,
                  borderRadius: LOGO,
                  backgroundColor: SESSIONS[i].color,
                  transformOrigin: 'left',
                  transform: [{ scaleX: bars[i] }],
                }}
              />
            ))}
            <Animated.View
              style={{
                position: 'absolute',
                left: 0.7 * LOGO - 2,
                top: -6,
                width: 4,
                height: LOGO + 12,
                borderRadius: 2,
                backgroundColor: t.now,
                transformOrigin: 'top',
                transform: [{ scaleY: line }],
              }}
            />
          </View>
          <Animated.Text
            style={{
              color: t.text,
              fontSize: 34,
              fontWeight: '800',
              letterSpacing: 3,
              marginLeft: 14,
              opacity: word,
              transform: [{ translateX: word.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }],
            }}
          >
            WICKTIME
          </Animated.Text>
        </View>
      </Animated.View>

      {SESSIONS.map((s, i) => (
        <Animated.View
          key={s.id}
          style={{
            position: 'absolute',
            top: H * 0.18 + i * (H * 0.17),
            left: -W * 0.25,
            width: W * 1.5,
            height: H * 0.2,
            borderRadius: H * 0.1,
            backgroundColor: s.color,
            opacity: sweep[i].interpolate({ inputRange: [0, 0.15, 0.85, 1], outputRange: [0, 0.9, 0.9, 0] }),
            transform: [{ rotate: '-22deg' }, { translateX: sweep[i].interpolate({ inputRange: [0, 1], outputRange: [-W * 1.8, W * 1.8] }) }],
          }}
        />
      ))}
    </Animated.View>
  );
}
