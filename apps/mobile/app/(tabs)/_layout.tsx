import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { fonts, useScript, useTheme } from '@munshi/ui';

export default function TabLayout() {
  const { t } = useTranslation();
  const theme = useTheme();
  const script = useScript();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarIcon: () => null,
        tabBarIconStyle: { display: 'none' },
        tabBarActiveTintColor: theme.colors.foreground,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarLabelStyle: {
          fontFamily: script === 'devanagari' ? fonts.devanagariMedium : fonts.bodyMedium,
          fontSize: theme.values['text-sm'],
        },
        tabBarStyle: {
          backgroundColor: theme.colors.background,
          borderTopColor: theme.colors.rule,
          height: theme.values['control-lg'] + theme.values.s2,
        },
      }}>
      <Tabs.Screen name="index" options={{ title: t('tabs.today') }} />
      <Tabs.Screen name="things" options={{ title: t('tabs.things') }} />
      <Tabs.Screen name="money" options={{ title: t('tabs.money') }} />
      <Tabs.Screen name="you" options={{ title: t('tabs.you') }} />
    </Tabs>
  );
}
