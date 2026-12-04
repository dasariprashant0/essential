import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AUTOSTART_OS, HEALTH_CHECKS, type AlarmHealth } from '@/hooks/useAlarmHealth';
import { nativeAlarms } from '@/services/alarms';
import { Button, Row, Text, useTheme } from '@munshi/ui';

/** Each switch with OK or Fix, plus autostart on phones that need it. Tapping opens the right settings page. */
export function PermissionList({ health }: { health: AlarmHealth }) {
  const { t } = useTranslation('you');
  const { perms, oem } = health;
  return (
    <View>
      {HEALTH_CHECKS.map(({ key, kind }) => (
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
  );
}

/** Books a ring 10 seconds out that the planner never sees. */
export function TestRing() {
  const { t } = useTranslation('you');
  const theme = useTheme();
  const [status, setStatus] = useState<string | null>(null);
  if (!nativeAlarms) return null;

  const ring = async () => {
    try {
      const mode = await nativeAlarms!.testRing(10, {
        title: t('alarmCheck.testTitle'),
        body: t('alarmCheck.testBody'),
      });
      setStatus(t('alarmCheck.testBooked', { mode }));
    } catch (e) {
      setStatus(String(e));
    }
  };

  return (
    <View style={{ gap: theme.values.s2 }}>
      <Button variant="solid" label={t('alarmCheck.testRing')} onPress={() => void ring()} />
      <Text variant="small" color="muted">
        {t('alarmCheck.testHelp')}
      </Text>
      {status ? <Text variant="small">{status}</Text> : null}
    </View>
  );
}
