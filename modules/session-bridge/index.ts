import { Platform } from 'react-native';
import Native, { type Capabilities, type LiveActivityPayload, type SoundInfo } from './src/SessionBridgeModule';

export type { Capabilities, LiveActivityPayload, SoundInfo };

/** True when running in a dev build / store build with the native module compiled in. */
export const hasNative = Native != null;

// In-memory fallback so the UI still runs in Expo Go, web and unit tests.
const mem = new Map<string, string>();
const BUILTIN: SoundInfo[] = [
  { id: 'chime', name: 'Chime', builtin: true },
  { id: 'pulse', name: 'Pulse', builtin: true },
  { id: 'rise', name: 'Rise', builtin: true },
  { id: 'bell', name: 'Bell', builtin: true },
  { id: 'default', name: 'System alarm', builtin: true },
];

const fallbackCaps: Capabilities = {
  platform: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
  osVersion: String(Platform.Version),
  alarmKit: false,
  alarmKitAuthorized: false,
  liveActivities: false,
  notifications: 'undetermined',
  exactAlarms: false,
  fullScreenIntent: false,
};

export const Bridge = {
  getItem: (key: string): string | null => (Native ? Native.getItem(key) : mem.get(key) ?? null),
  setItem: (key: string, value: string): void => (Native ? Native.setItem(key, value) : void mem.set(key, value)),
  setWidgetSnapshot: (json: string): void => (Native ? Native.setWidgetSnapshot(json) : void mem.set('snapshot', json)),
  getCapabilities: (): Promise<Capabilities> => (Native ? Native.getCapabilities() : Promise.resolve(fallbackCaps)),
  requestPermissions: (): Promise<Capabilities> => (Native ? Native.requestPermissions() : Promise.resolve(fallbackCaps)),
  schedule: (planJson: string) => (Native ? Native.schedule(planJson) : Promise.resolve({ scheduled: 0, backend: 'none' })),
  cancelAll: () => (Native ? Native.cancelAll() : Promise.resolve()),
  muteUntil: (ms: number) => (Native ? Native.muteUntil(ms) : Promise.resolve(0)),
  listSounds: (): Promise<SoundInfo[]> => (Native ? Native.listSounds() : Promise.resolve(BUILTIN)),
  importSound: (uri: string, name: string) => (Native ? Native.importSound(uri, name) : Promise.reject(new Error('Native modül yok (development build gerekli)'))),
  deleteSound: (id: string) => (Native ? Native.deleteSound(id) : Promise.resolve()),
  previewSound: (id: string) => (Native ? Native.previewSound(id) : Promise.resolve()),
  stopPreview: () => (Native ? Native.stopPreview() : Promise.resolve()),
  startLiveActivity: (p: LiveActivityPayload) => (Native ? Native.startLiveActivity(JSON.stringify(p)) : Promise.resolve(null)),
  endLiveActivities: () => (Native ? Native.endLiveActivities() : Promise.resolve()),
  openSettings: (kind: 'app' | 'notifications' | 'exactAlarm' | 'fullScreen') => (Native ? Native.openSettings(kind) : Promise.resolve()),
  consumePendingAction: (): string | null => (Native ? Native.consumePendingAction() : null),
};
