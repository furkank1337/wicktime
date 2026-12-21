import { useMemo } from 'react';
import type { ImageSourcePropType } from 'react-native';
import type { ThemeId } from '../engine';
import { useStore } from '../state/store';

export type Theme = {
  id: ThemeId;
  dark: boolean;
  bg: string;
  mesh: ImageSourcePropType;
  /** Landscape version of the mesh for wide windows (desktop browser, tablets turned sideways). */
  meshWide: ImageSourcePropType;
  card: string; // translucent "glass" over the mesh
  cardHi: string;
  border: string;
  text: string;
  sub: string;
  dim: string;
  accent: string;
  onAccent: string;
  warn: string;
  danger: string;
  orange: string;
  info: string;
  band: string; // weekend / holiday band on the bar
  rail: string; // empty lane on the bar
  now: string; // "now" line
  blockText: string;
  tabBar: string;
  skeleton: string;
  statusBar: 'light' | 'dark';
};

const base = { warn: '#F59E0B', danger: '#EF4444', orange: '#F97316', info: '#60A5FA', blockText: '#0B1220' };

export const THEMES: Record<ThemeId, Theme> = {
  ict: {
    ...base,
    id: 'ict',
    dark: true,
    bg: '#0E0E0E',
    mesh: require('../../assets/bg/ict.jpg'),
    meshWide: require('../../assets/bg/ict-wide.jpg'),
    card: 'rgba(24,24,24,0.78)',
    cardHi: 'rgba(40,40,40,0.9)',
    border: 'rgba(255,255,255,0.08)',
    text: '#E6E6E6',
    sub: '#9A9A9A',
    dim: '#666666',
    accent: '#089981',
    onAccent: '#FFFFFF',
    danger: '#F23645',
    band: 'rgba(150,150,150,0.20)',
    rail: 'rgba(255,255,255,0.05)',
    now: '#FFFFFF',
    tabBar: 'rgba(14,14,14,0.92)',
    skeleton: 'rgba(255,255,255,0.06)',
    statusBar: 'light',
  },
  black: {
    ...base,
    id: 'black',
    dark: true,
    bg: '#000000',
    mesh: require('../../assets/bg/black.jpg'),
    meshWide: require('../../assets/bg/black-wide.jpg'),
    card: 'rgba(16,16,16,0.85)',
    cardHi: 'rgba(32,32,32,0.95)',
    border: 'rgba(255,255,255,0.10)',
    text: '#FFFFFF',
    sub: '#A3A3A3',
    dim: '#6B6B6B',
    accent: '#F5F5F5',
    onAccent: '#000000',
    band: 'rgba(160,160,160,0.18)',
    rail: 'rgba(255,255,255,0.06)',
    now: '#FFFFFF',
    tabBar: 'rgba(0,0,0,0.94)',
    skeleton: 'rgba(255,255,255,0.07)',
    statusBar: 'light',
  },
  dark: {
    ...base,
    id: 'dark',
    dark: true,
    bg: '#0B1220',
    mesh: require('../../assets/bg/dark.jpg'),
    meshWide: require('../../assets/bg/dark-wide.jpg'),
    card: 'rgba(18,26,43,0.72)',
    cardHi: 'rgba(30,41,66,0.9)',
    border: 'rgba(255,255,255,0.08)',
    text: '#F8FAFC',
    sub: '#94A3B8',
    dim: '#64748B',
    accent: '#34D399',
    onAccent: '#0B1220',
    band: 'rgba(148,163,184,0.22)',
    rail: 'rgba(255,255,255,0.05)',
    now: '#FFFFFF',
    tabBar: 'rgba(11,18,32,0.92)',
    skeleton: 'rgba(255,255,255,0.06)',
    statusBar: 'light',
  },
  red: {
    ...base,
    id: 'red',
    dark: true,
    bg: '#120709',
    mesh: require('../../assets/bg/red.jpg'),
    meshWide: require('../../assets/bg/red-wide.jpg'),
    card: 'rgba(32,12,16,0.74)',
    cardHi: 'rgba(52,20,28,0.9)',
    border: 'rgba(255,200,210,0.10)',
    text: '#FFF1F2',
    sub: '#E9A3AE',
    dim: '#9F5A66',
    accent: '#F43F5E',
    onAccent: '#FFFFFF',
    danger: '#FF6B6B',
    band: 'rgba(233,163,174,0.16)',
    rail: 'rgba(255,255,255,0.05)',
    now: '#FFFFFF',
    tabBar: 'rgba(18,7,9,0.92)',
    skeleton: 'rgba(255,220,225,0.07)',
    statusBar: 'light',
  },
  light: {
    ...base,
    id: 'light',
    dark: false,
    bg: '#F5F7FB',
    mesh: require('../../assets/bg/light.jpg'),
    meshWide: require('../../assets/bg/light-wide.jpg'),
    card: 'rgba(255,255,255,0.78)',
    cardHi: 'rgba(241,245,249,0.95)',
    border: 'rgba(15,23,42,0.08)',
    text: '#0F172A',
    sub: '#475569',
    dim: '#94A3B8',
    accent: '#059669',
    onAccent: '#FFFFFF',
    warn: '#D97706',
    band: 'rgba(100,116,139,0.16)',
    rail: 'rgba(15,23,42,0.06)',
    now: '#0F172A',
    tabBar: 'rgba(255,255,255,0.92)',
    skeleton: 'rgba(15,23,42,0.06)',
    statusBar: 'dark',
  },
};

export const THEME_ORDER: ThemeId[] = ['ict', 'black', 'dark', 'red', 'light'];

export function useTheme(): Theme {
  const id = useStore((s) => s.settings.theme);
  return THEMES[id] ?? THEMES.dark;
}

/** Theme-aware styles, rebuilt only when the theme changes. */
export function useStyles<T>(factory: (t: Theme) => T): T {
  const t = useTheme();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => factory(t), [t]);
}
