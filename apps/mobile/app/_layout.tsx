import '@/i18n';

import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, useColorScheme } from 'react-native';

import { AppLockGate } from '@/components/AppLock';
import { DbContext, openAppDb, type AppDb } from '@/db';
import { applySettings } from '@/lib/format';
import { replan, syncAlarms, watchAlarms } from '@/services/planner';
import { startWatchdog } from '@/services/watchdog';
import { getSettings } from '@munshi/db';
import { Text, ThemeProvider, themeForScheme } from '@munshi/ui';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

function open(): AppDb | Error {
  try {
    const appDb = openAppDb();
    applySettings(getSettings(appDb.db));
    return appDb;
  } catch (e) {
    return e instanceof Error ? e : new Error(String(e));
  }
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const { i18n } = useTranslation();
  const theme = themeForScheme(scheme);
  // Opening and migrating is synchronous, so the splash only stays up for this first render.
  const [appDb] = useState(open);

  useEffect(() => {
    SplashScreen.hideAsync();
    if (appDb instanceof Error) return;
    void syncAlarms(appDb.db, appDb.ctx);
    void startWatchdog().catch(() => undefined);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void syncAlarms(appDb.db, appDb.ctx);
    });
    const unwatch = watchAlarms(appDb.db, appDb.ctx);
    return () => {
      sub.remove();
      unwatch();
    };
  }, [appDb]);

  // Replan on language change so notification text follows the app language.
  useEffect(() => {
    if (appDb instanceof Error) return;
    const onChange = () => void replan(appDb.db);
    i18n.on('languageChanged', onChange);
    return () => i18n.off('languageChanged', onChange);
  }, [appDb, i18n]);

  return (
    <ThemeProvider theme={theme.name} script={i18n.language === 'hi' ? 'devanagari' : 'latin'}>
      <StatusBar style={theme.name === 'dark' ? 'light' : 'dark'} />
      {appDb instanceof Error ? (
        <Text style={{ padding: theme.values.s5, marginTop: theme.values.s9 }} color="danger">
          {appDb.message}
        </Text>
      ) : (
        <DbContext.Provider value={appDb}>
          <AppLockGate>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: theme.colors.background },
              }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="onboarding" />
              <Stack.Screen name="add/index" options={{ presentation: 'modal' }} />
              <Stack.Screen name="add/quick" />
              <Stack.Screen name="add/[templateId]" />
              <Stack.Screen name="item/[id]" />
              <Stack.Screen name="alarm-check" />
              <Stack.Screen name="backup" />
              <Stack.Screen name="plan" />
              <Stack.Screen name="expense" options={{ presentation: 'modal' }} />
              <Stack.Screen name="log-amount" options={{ presentation: 'modal' }} />
              <Stack.Screen name="sample" />
            </Stack>
          </AppLockGate>
        </DbContext.Provider>
      )}
    </ThemeProvider>
  );
}
