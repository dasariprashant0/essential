// Interim alarms port for Expo Go and builds without the native module: expo-notifications date
// triggers on one temporary channel. Best effort only. Nag chaining and ringing need the native module
// (docs/architecture/alarms.md); this keeps the screens usable until that lands.

import type { AlarmRequest, AlarmsPort } from '@munshi/core';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

const CHANNEL = 'interim';

type Data = Omit<AlarmRequest, 'title' | 'body'>;

const isData = (d: unknown): d is Data =>
  !!d &&
  typeof d === 'object' &&
  typeof (d as Data).key === 'string' &&
  typeof (d as Data).requestCode === 'number';

let ready: Promise<void> | undefined;
// Expo Go can reject custom channels; then notifications go to its default channel.
let channelId: string | undefined;

function setup(): Promise<void> {
  ready ??= (async () => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    try {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Reminders',
        importance: AndroidImportance.HIGH,
      });
      channelId = CHANNEL;
    } catch (e) {
      console.warn('interim alarms: using the default channel', e);
    }
  })();
  return ready;
}

export async function requestInterimPermission(): Promise<boolean> {
  await setup();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export function createInterimAlarms(): AlarmsPort {
  async function scheduled() {
    await setup();
    return (await Notifications.getAllScheduledNotificationsAsync()).filter((n) => isData(n.content.data));
  }

  return {
    async book(alarm) {
      await setup();
      const at = Date.parse(alarm.fireAt);
      if (at <= Date.now()) return;
      const data: Data = {
        key: alarm.key,
        requestCode: alarm.requestCode,
        fireAt: alarm.fireAt,
        level: alarm.level,
        itemId: alarm.itemId,
      };
      await Notifications.scheduleNotificationAsync({
        identifier: alarm.key,
        content: { title: alarm.title, body: alarm.body || undefined, data },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId },
      });
    },
    async cancel(requestCode) {
      for (const n of await scheduled()) {
        if ((n.content.data as Data).requestCode === requestCode)
          await Notifications.cancelScheduledNotificationAsync(n.identifier);
      }
    },
    async list() {
      return (await scheduled()).map((n) => ({
        ...(n.content.data as Data),
        title: n.content.title ?? '',
        body: n.content.body ?? '',
      }));
    },
  };
}
