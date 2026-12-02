import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { newId, readJson, writeJson } from './storage';

const KEY = 'alarms.v1';
export const ALARM_CHANNEL = 'alarms';

export type Alarm = {
  id: string;
  label: string;
  at: string; // ISO timestamp
  enabled: boolean;
  notificationId: string | null;
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function setupAlarmPermissions(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ALARM_CHANNEL, {
      name: 'Alarms',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
      vibrationPattern: [0, 500, 500, 500, 500, 500],
      bypassDnd: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
    const exact = await Notifications.getExactAlarmPermissionsAsync();
    if (!exact.granted && exact.canAskAgain) {
      await Notifications.requestExactAlarmPermissionsAsync();
    }
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return requested.granted;
}

async function schedule(label: string, at: Date): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title: label || 'Alarm',
      body: at.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
      sound: 'default',
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: at,
      channelId: ALARM_CHANNEL,
      delivery: 'alarmClock',
    },
  });
}

export async function loadAlarms(): Promise<Alarm[]> {
  const alarms = await readJson<Alarm[]>(KEY, []);
  return alarms.sort((a, b) => a.at.localeCompare(b.at));
}

async function save(alarms: Alarm[]): Promise<Alarm[]> {
  await writeJson(KEY, alarms);
  return loadAlarms();
}

export async function addAlarm(label: string, at: Date): Promise<Alarm[]> {
  if (at.getTime() <= Date.now()) throw new Error('Pick a time in the future.');
  const notificationId = await schedule(label, at);
  const alarms = await loadAlarms();
  alarms.push({ id: newId(), label, at: at.toISOString(), enabled: true, notificationId });
  return save(alarms);
}

export async function toggleAlarm(id: string): Promise<Alarm[]> {
  const alarms = await loadAlarms();
  const alarm = alarms.find((a) => a.id === id);
  if (!alarm) return alarms;
  if (alarm.enabled) {
    if (alarm.notificationId) {
      await Notifications.cancelScheduledNotificationAsync(alarm.notificationId);
    }
    alarm.enabled = false;
    alarm.notificationId = null;
  } else {
    const at = new Date(alarm.at);
    if (at.getTime() <= Date.now()) throw new Error('This alarm time has already passed.');
    alarm.notificationId = await schedule(alarm.label, at);
    alarm.enabled = true;
  }
  return save(alarms);
}

export async function deleteAlarm(id: string): Promise<Alarm[]> {
  const alarms = await loadAlarms();
  const alarm = alarms.find((a) => a.id === id);
  if (alarm?.notificationId) {
    await Notifications.cancelScheduledNotificationAsync(alarm.notificationId);
  }
  return save(alarms.filter((a) => a.id !== id));
}
