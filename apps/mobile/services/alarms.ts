// Picks the alarms implementation. Until the native module (M2) is in the build, reminders go through
// best-effort notifications so the app works in Expo Go.

import type { AlarmsPort } from '@munshi/core';
import { createInterimAlarms, requestInterimPermission } from '@munshi/alarms/src/interim';

export const alarms: AlarmsPort = createInterimAlarms();

export const requestAlarmPermission = requestInterimPermission;
