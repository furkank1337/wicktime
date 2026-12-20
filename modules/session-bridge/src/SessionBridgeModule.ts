import { NativeModule, requireOptionalNativeModule } from 'expo';

export type NotificationStatus = 'granted' | 'denied' | 'undetermined';

export type Capabilities = {
  platform: 'ios' | 'android' | 'web';
  osVersion: string;
  /** iOS 26+ AlarmKit present */
  alarmKit: boolean;
  alarmKitAuthorized: boolean;
  liveActivities: boolean;
  notifications: NotificationStatus;
  /** Android: AlarmManager.canScheduleExactAlarms() */
  exactAlarms: boolean;
  /** Android 14+: NotificationManager.canUseFullScreenIntent() */
  fullScreenIntent: boolean;
};

export type SoundInfo = { id: string; name: string; builtin: boolean };

export type LiveActivityPayload = {
  title: string;
  subtitle: string;
  target: number; // ms
  color: string;
  kind: string;
};

declare class SessionBridgeModule extends NativeModule<{}> {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  /** Writes the widget snapshot to the shared container and reloads all widgets. */
  setWidgetSnapshot(json: string): void;
  getCapabilities(): Promise<Capabilities>;
  requestPermissions(): Promise<Capabilities>;
  /** Replace-all: cancels everything this app scheduled before, then schedules the given PlanItem[] JSON. */
  schedule(planJson: string): Promise<{ scheduled: number; backend: string }>;
  cancelAll(): Promise<void>;
  /** Cancels scheduled alarms/notifications firing before `untilMs` (used by "Bugünü sustur"). */
  muteUntil(untilMs: number): Promise<number>;
  listSounds(): Promise<SoundInfo[]>;
  importSound(uri: string, name: string): Promise<SoundInfo>;
  deleteSound(id: string): Promise<void>;
  previewSound(id: string): Promise<void>;
  stopPreview(): Promise<void>;
  startLiveActivity(json: string): Promise<string | null>;
  endLiveActivities(): Promise<void>;
  openSettings(kind: 'app' | 'notifications' | 'exactAlarm' | 'fullScreen'): Promise<void>;
  /** Android QS tile / iOS control may set an action while the app is closed ("muted:<ms>"). */
  consumePendingAction(): string | null;
}

export default requireOptionalNativeModule<SessionBridgeModule>('SessionBridge');
