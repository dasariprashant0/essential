import type { AlarmRequest } from '@munshi/core';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { useSettings } from '@/hooks/useMoneyMonth';
import { nativeAlarms, type OemProfile, type PermissionKind, type PermissionState } from '@/services/alarms';
import { lastAlarmError, replan } from '@/services/planner';
import { Button, Row, Text, useTheme } from '@munshi/ui';

type Shown =
  'notifications' | 'exactAlarm' | 'fullScreenIntent' | 'batteryUnrestricted' | 'ringChannelEnabled';
type Check = { key: Shown & keyof PermissionState; kind: PermissionKind };

const CHECKS: Check[] = [
  { key: 'notifications', kind: 'notifications' },
  { key: 'exactAlarm', kind: 'exactAlarm' },
  { key: 'fullScreenIntent', kind: 'fullScreenIntent' },
  { key: 'batteryUnrestricted', kind: 'battery' },
  { key: 'ringChannelEnabled', kind: 'ringChannel' },
];

const AUTOSTART_OS = new Set(['hyperos', 'miui', 'funtouchos', 'originos', 'coloros']);

/** On-phone diagnostics: is the native module there, what is allowed, what is booked, and a test ring. */
export default function AlarmCheckScreen() {
  const { t } = useTranslation('you');
  const theme = useTheme();
  const { db } = useSettings();
  const [perms, setPerms] = useState<PermissionState | null>(null);
  const [oem, setOem] = useState<OemProfile | null>(null);
  const [booked, setBooked] = useState<AlarmRequest[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState(lastAlarmError);

  const load = useCallback(async () => {
    try {
      const [p, o, list] = nativeAlarms
        ? await Promise.all([nativeAlarms.permissions(), nativeAlarms.oemProfile(), nativeAlarms.list()])
        : [null, null, []];
      setPerms(p);
      setOem(o);
      setBooked(list);
    } catch (e) {
      setStatus(String(e));
    }
    setError(lastAlarmError);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void load());
    return () => sub.remove();
  }, [load]);

  const testRing = async () => {
    if (!nativeAlarms) return;
    try {
      const mode = await nativeAlarms.testRing(10, {
        title: t('alarmCheck.testTitle'),
        body: t('alarmCheck.testBody'),
      });
      setStatus(t('alarmCheck.testBooked', { mode }));
    } catch (e) {
      setStatus(String(e));
    }
  };

  const replanNow = async () => {
    await replan(db).catch(() => undefined);
    setStatus(lastAlarmError ? null : t('alarmCheck.replanned'));
    await load();
  };

  const when = (ms: number) => new Date(ms).toLocaleString();

  return (
    <Screen title={t('alarmCheck.title')} onBack={() => router.back()}>
      <Text>{nativeAlarms ? t('alarmCheck.native') : t('alarmCheck.interim')}</Text>
      {oem ? (
        <Text variant="small" color="muted">
          {`${oem.brand} ${oem.model} · ${oem.os} ${oem.osVersion} · Android SDK ${oem.sdk}`}
        </Text>
      ) : null}

      {error ? (
        <View style={{ gap: theme.values.s1 }}>
          <Text variant="label" color="danger">
            {t('alarmCheck.lastError')}
          </Text>
          <Text variant="small" selectable>{`${when(error.at)}\n${error.message}`}</Text>
        </View>
      ) : null}

      {nativeAlarms ? (
        <>
          <View style={{ gap: theme.values.s2 }}>
            <Button variant="solid" label={t('alarmCheck.testRing')} onPress={() => void testRing()} />
            <Text variant="small" color="muted">
              {t('alarmCheck.testHelp')}
            </Text>
            {status ? <Text variant="small">{status}</Text> : null}
          </View>

          <View>
            <Text variant="label" accessibilityRole="header">
              {t('alarmCheck.permissions')}
            </Text>
            {CHECKS.map(({ key, kind }) => (
              <Row
                key={key}
                title={t(`alarmCheck.perm.${key}`)}
                trailing={perms ? (perms[key] ? t('alarmCheck.ok') : t('alarmCheck.fix')) : '…'}
                trailingColor={perms && !perms[key] ? 'danger' : 'ok'}
                onPress={() => void nativeAlarms?.openSettings(kind)}
              />
            ))}
            {oem && AUTOSTART_OS.has(oem.os) ? (
              <Row
                title={t('alarmCheck.perm.autostart')}
                meta={t('alarmCheck.autostartHelp')}
                trailing={t('alarmCheck.open')}
                onPress={() => void nativeAlarms?.openSettings('autostart')}
              />
            ) : null}
          </View>

          <View style={{ gap: theme.values.s2 }}>
            <Text variant="label" accessibilityRole="header">
              {t('alarmCheck.booked', { count: booked.length })}
            </Text>
            {booked.length === 0 ? (
              <Text variant="small" color="muted">
                {t('alarmCheck.none')}
              </Text>
            ) : (
              booked
                .slice()
                .sort((a, b) => a.fireAt.localeCompare(b.fireAt))
                .map((a) => (
                  <Row
                    key={a.requestCode}
                    title={a.title || a.key}
                    meta={when(Date.parse(a.fireAt))}
                    trailing={a.level}
                  />
                ))
            )}
            <Button label={t('alarmCheck.replan')} onPress={() => void replanNow()} />
          </View>
        </>
      ) : null}
    </Screen>
  );
}
