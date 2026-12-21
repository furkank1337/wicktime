/**
 * Motion language (no extra dependencies – RN Animated on the native driver):
 *  - Appear:     content rises + sharpens in, staggered (Flutter login reference)
 *  - GrowX:      bars / progress grow from the left edge (glass dashboard reference)
 *  - useCountUp: numbers count up from 0 when a screen appears
 *  - Skeleton:   frosted placeholder cards during a tab switch
 * Everything collapses to instant when the OS "reduce motion" setting is on.
 */
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, type StyleProp, View, type ViewStyle } from 'react-native';
import { useTheme } from './theme';

export const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1); // expo-out-ish, matches both references
export const EASE_IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);

let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled?.()
  .then((v) => (reduceMotion = v))
  .catch(() => undefined);
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => (reduceMotion = v));
export const isReduceMotion = () => reduceMotion;

/** Base delay for Appear (lets the intro finish before content rises). Changing `epoch` replays entrances. */
export const MotionContext = createContext<{ baseDelay: number; epoch: number }>({ baseDelay: 0, epoch: 0 });

export function Appear({ i = 0, children, style, distance = 18 }: { i?: number; children: React.ReactNode; style?: StyleProp<ViewStyle>; distance?: number; span?: 'full' }) {
  const { baseDelay, epoch } = useContext(MotionContext);
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion) {
      v.setValue(1);
      return;
    }
    v.setValue(0);
    const a = Animated.timing(v, { toValue: 1, duration: 520, delay: baseDelay + Math.min(i, 10) * 65, easing: EASE_OUT, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [epoch, baseDelay, i, v]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Scales a child in from its left edge. `width` must be the final pixel width. */
export function GrowX({ delay = 0, style, children, replayKey }: { delay?: number; style?: StyleProp<ViewStyle>; children?: React.ReactNode; replayKey?: string | number }) {
  const { baseDelay, epoch } = useContext(MotionContext);
  const v = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) {
      v.setValue(1);
      return;
    }
    v.setValue(0);
    const a = Animated.timing(v, { toValue: 1, duration: 700, delay: baseDelay + delay, easing: EASE_OUT, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [epoch, baseDelay, delay, replayKey, v]);
  return <Animated.View style={[style, { transformOrigin: 'left', transform: [{ scaleX: v }] }]}>{children}</Animated.View>;
}

/** Counts from 0 to `target` (ease-out, ~800 ms) whenever the screen appears or the target changes. */
export function useCountUp(target: number, duration = 800): number {
  const { baseDelay, epoch } = useContext(MotionContext);
  const [val, setVal] = useState(reduceMotion ? target : 0);
  useEffect(() => {
    if (reduceMotion || target === 0) {
      setVal(target);
      return;
    }
    let raf = 0;
    let start = 0;
    const timer = setTimeout(() => {
      const step = (ts: number) => {
        if (!start) start = ts;
        const p = Math.min(1, (ts - start) / duration);
        const e = 1 - Math.pow(1 - p, 3);
        setVal(Math.round(target * e));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, baseDelay + 120);
    setVal(0);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [target, duration, epoch, baseDelay]);
  return val;
}

/** Soft breathing opacity for "live" elements (active session block, now line). */
export function Pulse({ children, style, min = 0.7 }: { children?: React.ReactNode; style?: StyleProp<ViewStyle>; min?: number }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: min, duration: 1100, easing: EASE_IN_OUT, useNativeDriver: true }),
        Animated.timing(v, { toValue: 1, duration: 1100, easing: EASE_IN_OUT, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, min]);
  return <Animated.View style={[style, { opacity: v }]}>{children}</Animated.View>;
}

/** Frosted placeholder cards shown for a beat while a new tab mounts (glass-dashboard reference). */
/**
 * Placeholder cards that fade out over the incoming screen. `trigger` changes on every tab switch; each change
 * restarts the fade and the overlay always unmounts at the end (a stopped fade used to leave it on screen,
 * half transparent, over the new screen's cards).
 */
export function Skeleton({ trigger }: { trigger: number }) {
  const t = useTheme();
  const v = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (!trigger || reduceMotion) return;
    setMounted(true);
    v.setValue(1);
    const a = Animated.timing(v, { toValue: 0, duration: 380, delay: 140, easing: EASE_OUT, useNativeDriver: true });
    a.start(({ finished }) => finished && setMounted(false));
    const failSafe = setTimeout(() => setMounted(false), 900);
    return () => {
      a.stop();
      clearTimeout(failSafe);
    };
  }, [trigger, v]);
  if (!mounted) return null;
  const block = (h: number, key: number) => (
    <View key={key} style={{ height: h, borderRadius: 16, backgroundColor: t.skeleton, borderWidth: 1, borderColor: t.border, marginBottom: 12 }} />
  );
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, padding: 16, opacity: v }}>
      {block(70, 0)}
      {block(190, 1)}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>{block(120, 2)}</View>
        <View style={{ flex: 1 }}>{block(120, 3)}</View>
      </View>
      {block(160, 4)}
    </Animated.View>
  );
}
