import type { AlarmRequest, AlarmsPort } from '@munshi/core';

/** What the native module stores per alarm: the request plus the instant in epoch ms. */
export type NativeAlarm = AlarmRequest & { fireAtMs: number };

/** How Android booked it. `inexact` means the exact-alarm permission is missing; Health must say so. */
export type BookMode = 'alarmClock' | 'exact' | 'inexact';

/**
 * Something that happened while JS may not have been running.
 * - fired: the OS fired it (feed to handleFired for nag chaining)
 * - done: Mark done from the notification or ring screen
 * - dismissed: Stop on a ring
 * - timeout: a ring played for five minutes with no answer
 * - missed: its time passed while the phone was off ("Missed while your phone was off")
 */
export type FireEvent = {
  key: string;
  action: 'fired' | 'done' | 'dismissed' | 'timeout' | 'missed';
  /** When the event happened, epoch ms. */
  at: number;
  /** When the alarm fired, or was due for `missed`, epoch ms. */
  firedAt: number;
};

export type PermissionState = {
  notifications: boolean;
  exactAlarm: boolean;
  fullScreenIntent: boolean;
  batteryUnrestricted: boolean;
  dndAccess: boolean;
  ringChannelEnabled: boolean;
  notifyChannelEnabled: boolean;
  nagChannelEnabled: boolean;
};

export type PermissionKind =
  'notifications' | 'ringChannel' | 'exactAlarm' | 'fullScreenIntent' | 'battery' | 'dnd' | 'autostart';

export type OemProfile = {
  manufacturer: string;
  brand: string;
  model: string;
  /** hyperos, miui, funtouchos, originos, coloros, oneui or android */
  os: string;
  osVersion: string;
  sdk: number;
};

/** The raw native module, `MunshiAlarms` in Kotlin. Only this package talks to it. */
export interface NativeAlarmsModule {
  book(alarm: NativeAlarm): Promise<BookMode>;
  cancel(requestCode: number): Promise<void>;
  list(): Promise<NativeAlarm[]>;
  consumeFireEvents(): Promise<FireEvent[]>;
  ensureChannels(): Promise<void>;
  testRing(seconds: number, title: string, body: string): Promise<BookMode>;
  stopRinging(): Promise<void>;
  dismissItem(itemId: string): Promise<void>;
  setPrivate(on: boolean): Promise<void>;
  permissions(): Promise<PermissionState>;
  oemProfile(): Promise<OemProfile>;
  openSettings(kind: PermissionKind): Promise<boolean>;
  addListener(event: 'onAlarmEvent', listener: (e: FireEvent) => void): { remove(): void };
}

/** The planner's port plus everything Health, onboarding and the app shell need. */
export interface Alarms extends AlarmsPort {
  consumeFireEvents(): Promise<FireEvent[]>;
  onEvent(listener: (e: FireEvent) => void): () => void;
  permissions(): Promise<PermissionState>;
  openSettings(kind: PermissionKind): Promise<boolean>;
  oemProfile(): Promise<OemProfile>;
  ensureChannels(): Promise<void>;
  testRing(seconds: number, text: { title: string; body: string }): Promise<BookMode>;
  stopRinging(): Promise<void>;
  /** Stops a ring and drops a snooze that belong to this item (marked done or deleted in the app). */
  dismissItem(itemId: string): Promise<void>;
  /** App lock: generic text on the lock screen, no screenshots. */
  setPrivate(on: boolean): Promise<void>;
}
