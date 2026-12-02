// @munshi/alarms: the only code that books alarms on the phone (ADR 0007, docs/architecture/alarms.md).
// Screens never import this; the app shell hands `createNativeAlarms()` to the planner.
import { requireOptionalNativeModule } from 'expo';

import { createAlarmsPort } from './port';
import type { Alarms, NativeAlarmsModule } from './types';

export * from './types';
export { createAlarmsPort, TEST_KEY_PREFIX } from './port';
export { OEM_GUIDES, oemGuide, type OemGuide, type OemStep } from './oem';
export { createInterimAlarms, requestInterimPermission } from './interim';

const native = requireOptionalNativeModule<NativeAlarmsModule>('MunshiAlarms');

/** False in Expo Go and on web, where the Kotlin module isn't compiled in. */
export const isNativeAlarmsAvailable = (): boolean => native != null;

export function createNativeAlarms(): Alarms {
  if (!native) throw new Error('MunshiAlarms native module is not in this build. Use a development build.');
  return createAlarmsPort(native);
}
