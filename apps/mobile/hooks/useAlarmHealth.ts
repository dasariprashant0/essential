import type { AlarmRequest } from '@munshi/core';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { nativeAlarms, type OemProfile, type PermissionKind, type PermissionState } from '@/services/alarms';
import { lastAlarmError } from '@/services/planner';

export type HealthCheck =
  'notifications' | 'exactAlarm' | 'fullScreenIntent' | 'batteryUnrestricted' | 'ringChannelEnabled';

/** The switches that decide whether an alarm rings, and the settings page that fixes each. */
export const HEALTH_CHECKS: { key: HealthCheck; kind: PermissionKind }[] = [
  { key: 'notifications', kind: 'notifications' },
  { key: 'exactAlarm', kind: 'exactAlarm' },
  { key: 'fullScreenIntent', kind: 'fullScreenIntent' },
  { key: 'batteryUnrestricted', kind: 'battery' },
  { key: 'ringChannelEnabled', kind: 'ringChannel' },
];

/** Phone makers whose task killers stop alarms of apps without autostart. */
export const AUTOSTART_OS = new Set(['hyperos', 'miui', 'funtouchos', 'originos', 'coloros']);

export type AlarmHealth = {
  perms: PermissionState | null;
  oem: OemProfile | null;
  booked: AlarmRequest[];
  error: typeof lastAlarmError;
  loadError: string | null;
  /** Count of switches that are off. Zero in Expo Go, where nothing can be checked. */
  fixes: number;
  reload: () => Promise<void>;
};

/** Reads permission state, phone profile and booked alarms; refreshes when the app comes back from Settings. */
export function useAlarmHealth(): AlarmHealth {
  const [perms, setPerms] = useState<PermissionState | null>(null);
  const [oem, setOem] = useState<OemProfile | null>(null);
  const [booked, setBooked] = useState<AlarmRequest[]>([]);
  const [error, setError] = useState(lastAlarmError);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const [p, o, list] = nativeAlarms
        ? await Promise.all([nativeAlarms.permissions(), nativeAlarms.oemProfile(), nativeAlarms.list()])
        : [null, null, []];
      setPerms(p);
      setOem(o);
      setBooked(list);
      setLoadError(null);
    } catch (e) {
      setLoadError(String(e));
    }
    setError(lastAlarmError);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(reload);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void reload());
    return () => sub.remove();
  }, [reload]);

  const fixes = perms ? HEALTH_CHECKS.filter(({ key }) => !perms[key]).length : 0;
  return { perms, oem, booked, error, loadError, fixes, reload };
}
