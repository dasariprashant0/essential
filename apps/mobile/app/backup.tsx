import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { useDb } from '@/db';
import { date } from '@/lib/format';
import {
  deleteEverything,
  pickBackup,
  shareBackup,
  shareCsv,
  snapshotDate,
  undoLastChange,
} from '@/services/backup';
import { Button, Text, useTheme } from '@munshi/ui';

/** Backup to a file, restore from one, delete everything. Android's own backup also copies the data to Google Drive. */
export default function BackupScreen() {
  const { t } = useTranslation('you');
  const { t: tc } = useTranslation();
  const theme = useTheme();
  const appDb = useDb();
  const [status, setStatus] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState(snapshotDate);

  const backup = async () => {
    try {
      await shareBackup(appDb);
      setStatus(t('backup.shared'));
    } catch (e) {
      setStatus(String(e));
    }
  };

  const restore = async () => {
    const picked = await pickBackup(appDb).catch(() => ({ ok: false, error: 'unreadable' }) as const);
    if (!picked.ok) {
      if (picked.error !== 'canceled') setStatus(t(`backup.error.${picked.error}`));
      return;
    }
    Alert.alert(
      t('backup.restoreTitle'),
      t('backup.restoreBody', { count: picked.items, date: date(picked.exportedAt.slice(0, 10)) }),
      [
        { text: tc('common.cancel'), style: 'cancel' },
        {
          text: t('backup.restoreConfirm'),
          style: 'destructive',
          onPress: () =>
            void picked.restore().then(
              (n) => {
                setStatus(t('backup.restored', { count: n }));
                router.replace('/');
              },
              // The restore runs in one transaction, so a bad file leaves the phone's data as it was;
              // if only the alarms failed, the data is in and the alarm check shows why.
              () => {
                setSnapshot(snapshotDate());
                setStatus(t('backup.error.afterRestore'));
              },
            ),
        },
      ],
    );
  };

  const wipe = () =>
    Alert.alert(t('backup.deleteTitle'), t('backup.deleteBody'), [
      { text: tc('common.cancel'), style: 'cancel' },
      {
        text: t('backup.deleteConfirm'),
        style: 'destructive',
        onPress: () =>
          void deleteEverything(appDb)
            .then(
              () => setStatus(t('backup.deleted')),
              () => setStatus(t('backup.alarmsFailed')),
            )
            .finally(() => setSnapshot(snapshotDate())),
      },
    ]);

  return (
    <Screen title={t('backup.title')} onBack={() => router.back()}>
      <Text color="muted">{t('backup.intro')}</Text>
      <View style={{ gap: theme.values.s3 }}>
        <Button variant="solid" label={t('backup.now')} onPress={() => void backup()} />
        <Button label={t('backup.restore')} onPress={() => void restore()} />
        <Button
          variant="ghost"
          label={t('backup.csv')}
          onPress={() => void shareCsv(appDb).catch((e: unknown) => setStatus(String(e)))}
        />
        {status ? <Text variant="small">{status}</Text> : null}
      </View>
      {snapshot ? (
        <Button
          variant="line"
          label={t('backup.undo', { date: date(snapshot.slice(0, 10)) })}
          onPress={() =>
            void undoLastChange(appDb).then(
              (n) => setStatus(t('backup.restored', { count: n })),
              () => setStatus(t('backup.error.unreadable')),
            )
          }
        />
      ) : null}
      <View style={{ gap: theme.values.s2 }}>
        <Text variant="label">{t('backup.dangerTitle')}</Text>
        <Button variant="danger" label={t('backup.delete')} onPress={wipe} />
      </View>
    </Screen>
  );
}
