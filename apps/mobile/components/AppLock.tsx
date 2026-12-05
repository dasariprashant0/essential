import * as LocalAuthentication from 'expo-local-authentication';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, StyleSheet, View } from 'react-native';

import { getKv, setKv, useDb } from '@/db';
import { nativeAlarms } from '@/services/alarms';
import { Button, Text, useTheme } from '@munshi/ui';

const KEY = 'appLock';
/** Coming back within this long after leaving the app doesn't ask again. */
const GRACE_MS = 60_000;

export function isAppLockOn(db: Parameters<typeof getKv>[0]): boolean {
  return getKv<boolean>(db, KEY) === true;
}

/** Turns the lock on only after the user proves they can unlock, so nobody locks themselves out. */
export async function setAppLock(
  db: Parameters<typeof setKv>[0],
  on: boolean,
  prompt: string,
): Promise<boolean> {
  if (on) {
    if (!(await LocalAuthentication.hasHardwareAsync())) return false;
    const result = await LocalAuthentication.authenticateAsync({ promptMessage: prompt });
    if (!result.success) return false;
  }
  setKv(db, KEY, on);
  await applyPrivacy(on);
  return true;
}

function applyPrivacy(on: boolean): Promise<void> {
  return nativeAlarms?.setPrivate(on).catch(() => undefined) ?? Promise.resolve();
}

/** Covers the app with an unlock screen on open and after it's been in the background a while. */
export function AppLockGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation('you');
  const theme = useTheme();
  const { db } = useDb();
  const [locked, setLocked] = useState(() => isAppLockOn(db));
  const leftAt = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    // The phone's screen lock was removed (or this is a restored copy on a phone without one): nothing
    // can unlock, and the lock protects nothing, so turn it off rather than lock the user out.
    if ((await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE) {
      setKv(db, KEY, false);
      void applyPrivacy(false);
      setLocked(false);
      return;
    }
    const result = await LocalAuthentication.authenticateAsync({ promptMessage: t('lock.prompt') });
    if (result.success) setLocked(false);
  }, [db, t]);

  // FLAG_SECURE belongs to the window, so it is set again on every launch.
  useEffect(() => {
    void applyPrivacy(isAppLockOn(db));
  }, [db]);

  // Only on mount: later prompts come from the AppState listener or the button.
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || !locked) return;
    asked.current = true;
    void Promise.resolve().then(unlock);
  }, [locked, unlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') leftAt.current = Date.now();
      if (s === 'active' && leftAt.current && isAppLockOn(db) && Date.now() - leftAt.current > GRACE_MS) {
        leftAt.current = null;
        setLocked(true);
        void unlock();
      }
    });
    return () => sub.remove();
  }, [db, unlock]);

  return (
    <View style={styles.fill}>
      {children}
      {locked ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            styles.cover,
            { backgroundColor: theme.colors.background, gap: theme.values.s4 },
          ]}>
          <Text variant="label">{t('lock.locked')}</Text>
          <Button variant="solid" label={t('lock.unlock')} onPress={() => void unlock()} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  cover: { alignItems: 'center', justifyContent: 'center', padding: 24 },
});
