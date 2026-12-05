// Pure wrapper over the native module, so it can be unit-tested without a phone.
import type { AlarmRequest } from '@munshi/core';

import type { Alarms, FireEvent, NativeAlarm, NativeAlarmsModule } from './types';

/** Keys the module uses for test alarms; the planner and the db never see them. */
export const TEST_KEY_PREFIX = 'test:';

const LEVELS = new Set(['notify', 'nag', 'ring']);

export function toNative(alarm: AlarmRequest): NativeAlarm {
  const fireAtMs = Date.parse(alarm.fireAt);
  if (Number.isNaN(fireAtMs)) throw new Error(`fireAt is not an ISO instant: ${alarm.fireAt}`);
  if (!Number.isInteger(alarm.requestCode))
    throw new Error(`requestCode must be an integer: ${alarm.requestCode}`);
  if (!LEVELS.has(alarm.level)) throw new Error(`Unknown level: ${alarm.level}`);
  return { ...alarm, fireAtMs };
}

export function fromNative(a: NativeAlarm): AlarmRequest {
  return {
    key: a.key,
    requestCode: a.requestCode,
    fireAt: a.fireAt,
    level: a.level,
    title: a.title,
    body: a.body,
    itemId: a.itemId,
  };
}

const isTest = (e: FireEvent) => e.key.startsWith(TEST_KEY_PREFIX);

export function createAlarmsPort(native: NativeAlarmsModule): Alarms {
  return {
    async book(alarm) {
      await native.book(toNative(alarm));
    },
    cancel: (requestCode) => native.cancel(requestCode),
    async list() {
      return (await native.list()).filter((a) => !a.key.startsWith(TEST_KEY_PREFIX)).map(fromNative);
    },
    async consumeFireEvents() {
      return (await native.consumeFireEvents()).filter((e) => !isTest(e));
    },
    onEvent(listener) {
      const sub = native.addListener('onAlarmEvent', (e) => {
        if (!isTest(e)) listener(e);
      });
      return () => sub.remove();
    },
    permissions: () => native.permissions(),
    openSettings: (kind) => native.openSettings(kind),
    oemProfile: () => native.oemProfile(),
    ensureChannels: () => native.ensureChannels(),
    testRing: (seconds, { title, body }) => native.testRing(seconds, title, body),
    stopRinging: () => native.stopRinging(),
    dismissItem: (itemId) => native.dismissItem(itemId),
    setPrivate: (on) => native.setPrivate(on),
  };
}
