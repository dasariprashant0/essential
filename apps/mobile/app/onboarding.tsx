import { onboardingChips } from '@munshi/templates';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PermissionList, TestRing } from '@/components/Reliability';
import { Screen } from '@/components/Screen';
import { setKv, useDb } from '@/db';
import { useItems } from '@/db/hooks';
import { useAlarmHealth } from '@/hooks/useAlarmHealth';
import { locale } from '@/lib/format';
import { nativeAlarms, requestAlarmPermission } from '@/services/alarms';
import { Button, Chip, ChipGroup, Row, Text, useTheme } from '@munshi/ui';

type Step = 'welcome' | 'pick' | 'setup' | 'reliability';

/** First run: welcome, pick what to track, fill the dates, make reminders reliable (docs/product/screens.md). */
export default function Onboarding() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { db } = useDb();
  const items = useItems();
  const health = useAlarmHealth();
  const [step, setStep] = useState<Step>('welcome');
  const [picked, setPicked] = useState<string[]>([]);
  const lang = locale();
  const chips = onboardingChips();

  const added = useMemo(() => new Set(items.map((i) => i.templateId)), [items]);
  const ready = picked.filter((id) => added.has(id)).length;

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const toReliability = async () => {
    await requestAlarmPermission().catch(() => false);
    await health.reload();
    setStep('reliability');
  };

  const finish = () => {
    setKv(db, 'onboarded', true);
    router.replace('/');
  };

  const stepLabel = (n: number) => t('onboarding.step', { n, of: 3 });

  if (step === 'welcome') {
    return (
      <Screen
        title={t('appName')}
        footer={
          <View style={{ gap: theme.values.s2 }}>
            <Button variant="solid" label={t('onboarding.start')} onPress={() => setStep('pick')} />
            <Button variant="ghost" label={t('onboarding.restore')} onPress={() => router.push('/backup')} />
          </View>
        }>
        <View style={{ gap: theme.values.s2 }}>
          <Text>{t('onboarding.pitch1')}</Text>
          <Text>{t('onboarding.pitch2')}</Text>
          <Text>{t('onboarding.pitch3')}</Text>
          <Text color="muted">{t('onboarding.promise')}</Text>
        </View>
      </Screen>
    );
  }

  if (step === 'pick') {
    return (
      <Screen
        eyebrow={stepLabel(1)}
        title={t('onboarding.pick')}
        onBack={() => setStep('welcome')}
        footer={
          <View style={{ gap: theme.values.s2 }}>
            <Button
              variant="solid"
              label={t('common.next')}
              disabled={picked.length === 0}
              onPress={() => setStep('setup')}
            />
            <Button variant="ghost" label={t('onboarding.skip')} onPress={() => void toReliability()} />
          </View>
        }>
        <ChipGroup>
          {chips.map((tpl) => (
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
      </Screen>
    );
  }

  if (step === 'setup') {
    return (
      <Screen
        eyebrow={stepLabel(2)}
        title={t('onboarding.setupTitle')}
        onBack={() => setStep('pick')}
        footer={<Button variant="solid" label={t('common.next')} onPress={() => void toReliability()} />}>
        <Text color="muted">{t('onboarding.setupHint')}</Text>
        <View>
          {picked.map((id) => {
            const tpl = chips.find((c) => c.id === id);
            if (!tpl) return null;
            const done = added.has(id);
            return (
              <Row
                key={id}
                title={tpl.name[lang]}
                trailing={done ? t('onboarding.added') : t('onboarding.fill')}
                trailingColor={done ? 'ok' : 'accent'}
                onPress={() => {
                  // Already added: open it to check or edit, instead of a blank form that adds a second.
                  const existing = items.find((i) => i.templateId === id && !i.deletedAt);
                  router.push({
                    pathname: '/add/[templateId]',
                    params: existing
                      ? { templateId: id, itemId: existing.id, back: '1' }
                      : { templateId: id, back: '1' },
                  });
                }}
              />
            );
          })}
        </View>
        <Text variant="small" color="muted">
          {t('onboarding.ready', { count: ready })}
        </Text>
      </Screen>
    );
  }

  return (
    <Screen
      eyebrow={stepLabel(3)}
      title={t('onboarding.reliableTitle')}
      onBack={() => setStep(picked.length ? 'setup' : 'pick')}
      footer={
        <View style={{ gap: theme.values.s2 }}>
          <Button variant="solid" label={t('onboarding.done')} onPress={finish} />
          {health.fixes > 0 ? (
            <Button variant="ghost" label={t('onboarding.later')} onPress={finish} />
          ) : null}
        </View>
      }>
      <Text>
        {health.oem
          ? t('onboarding.phoneFound', { brand: health.oem.brand, count: health.fixes })
          : t('onboarding.reliableHint')}
      </Text>
      {nativeAlarms ? (
        <>
          <PermissionList health={health} />
          <TestRing />
        </>
      ) : null}
    </Screen>
  );
}
