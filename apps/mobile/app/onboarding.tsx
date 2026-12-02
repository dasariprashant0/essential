import { onboardingChips } from '@munshi/templates';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/Screen';
import { setKv, useDb } from '@/db';
import { locale } from '@/lib/format';
import { requestAlarmPermission } from '@/services/alarms';
import { Button, Chip, ChipGroup, Text, useTheme } from '@munshi/ui';

export default function Onboarding() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { db } = useDb();
  const [picked, setPicked] = useState<string[]>([]);
  const lang = locale();

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const finish = async () => {
    setKv(db, 'onboarded', true);
    await requestAlarmPermission().catch(() => false);
    router.replace('/');
    if (picked[0]) router.push(`/add/${picked[0]}`);
  };

  return (
    <Screen
      title={t('appName')}
      footer={
        <View style={{ gap: theme.values.s2 }}>
          <Button variant="solid" label={t('onboarding.start')} onPress={finish} />
        </View>
      }>
      <View style={{ gap: theme.values.s2 }}>
        <Text>{t('onboarding.pitch1')}</Text>
        <Text>{t('onboarding.pitch2')}</Text>
        <Text color="muted">{t('onboarding.promise')}</Text>
      </View>
      <View style={{ gap: theme.values.s3 }}>
        <Text variant="label">{t('onboarding.pick')}</Text>
        <ChipGroup>
          {onboardingChips().map((tpl) => (
            <Chip
              key={tpl.id}
              label={tpl.name[lang]}
              selected={picked.includes(tpl.id)}
              onPress={() => toggle(tpl.id)}
            />
          ))}
        </ChipGroup>
        <Text variant="small" color="muted">
          {t('onboarding.pickHint')}
        </Text>
      </View>
    </Screen>
  );
}
