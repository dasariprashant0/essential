// Picks the alarms implementation: the native module in a development or preview build, best-effort
// notifications in Expo Go (docs/architecture/alarms.md).

import {
  createInterimAlarms,
  createNativeAlarms,
  isNativeAlarmsAvailable,
  requestInterimPermission,
  type Alarms,
} from '@munshi/alarms';

export type { OemProfile, PermissionKind, PermissionState } from '@munshi/alarms';
import type { AlarmsPort } from '@munshi/core';
import * as Notifications from 'expo-notifications';

/** The native module with its extras (permissions, test ring, events), or null in Expo Go. */
export const nativeAlarms: Alarms | null = isNativeAlarmsAvailable() ? createNativeAlarms() : null;

export const alarms: AlarmsPort = nativeAlarms ?? createInterimAlarms();

/** POST_NOTIFICATIONS. The native build creates its own channels, so only the prompt is needed there. */
export async function requestAlarmPermission(): Promise<boolean> {
  if (!nativeAlarms) return requestInterimPermission();
  if ((await Notifications.getPermissionsAsync()).granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}
