import { money, upi } from '@munshi/core';
import { setSetting } from '@munshi/db';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { isAppLockOn, setAppLock } from '@/components/AppLock';
import { useAlarmHealth } from '@/hooks/useAlarmHealth';
import { useSettings } from '@/hooks/useMoneyMonth';
import { LANGUAGES, type Language } from '@/i18n';
import { applyAppearance, setCurrency } from '@/lib/format';
import { Button, Chip, ChipGroup, Field, Row, Segmented, Text, useTheme } from '@munshi/ui';

export default function YouScreen() {
  const { t, i18n } = useTranslation('you');
  const { t: tc } = useTranslation();
  const theme = useTheme();
  const { db, settings, refresh } = useSettings();
  const health = useAlarmHealth();
  const [lockOn, setLockOn] = useState(() => isAppLockOn(db));
  const changeLock = async (on: boolean) => {
    if (await setAppLock(db, on, t('lock.prompt'))) setLockOn(on);
  };
  const [name, setName] = useState(settings.myName ?? '');
  const [upiId, setUpiId] = useState(settings.myUpiId ?? '');
  const names: Record<Language, string> = { en: t('english'), hi: t('hindi') };

  const upiTrimmed = upiId.trim();
  const upiError = upiTrimmed !== '' && !upi.isUpiId(upiTrimmed) ? t('payments.upiInvalid') : undefined;

  const changeCurrency = (code: money.Currency) => {
    if (code === settings.currency) return;
    const apply = () => {
      setSetting(db, 'currency', code);
      setCurrency(code);
      refresh();
    };
    // Amounts are stored as plain numbers; switching relabels them, it doesn't convert. Say so first.
    Alert.alert(t('currencyChangeTitle', { code }), t('currencyChangeBody', { code }), [
      { text: tc('common.cancel'), style: 'cancel' },
      { text: t('currencyChangeConfirm'), onPress: apply },
    ]);
  };

  const saveName = () => {
    setSetting(db, 'myName', name.trim() || null);
    refresh();
  };
  const saveUpi = () => {
    if (upiError) return;
    setSetting(db, 'myUpiId', upiTrimmed || null);
    refresh();
  };
  const changeLeaves = (by: number) => {
    setSetting(db, 'paidLeaves', Math.max(0, Math.min(10, settings.paidLeaves + by)));
    refresh();
  };

  return (
    <Screen title={tc('tabs.you')}>
      <Segmented
        label={t('language')}
        options={LANGUAGES.map((lng) => ({ value: lng, label: names[lng] }))}
        value={(LANGUAGES as readonly string[]).includes(i18n.language) ? (i18n.language as Language) : 'en'}
        onChange={(lng) => {
          setSetting(db, 'language', lng);
          void i18n.changeLanguage(lng);
        }}
      />

      <View style={{ gap: theme.values.s1 }}>
        <Text variant="label">{t('currency')}</Text>
        <ChipGroup>
          {(Object.keys(money.CURRENCIES) as money.Currency[]).map((code) => (
            <Chip
              key={code}
              label={
                money.CURRENCIES[code].trim() === code ? code : `${money.CURRENCIES[code].trim()} ${code}`
              }
              selected={settings.currency === code}
              onPress={() => changeCurrency(code)}
            />
          ))}
        </ChipGroup>
      </View>

      <Row
        title={t('alarmCheck.link')}
        meta={health.fixes > 0 ? t('alarmCheck.banner', { count: health.fixes }) : t('alarmCheck.linkHelp')}
        metaColor={health.fixes > 0 ? 'danger' : 'muted'}
        trailing="›"
        onPress={() => router.push('/alarm-check')}
      />

      <Row
        title={t('backup.title')}
        meta={t('backup.linkHelp')}
        trailing="›"
        onPress={() => router.push('/backup')}
      />

      <Segmented
        label={t('appearance.title')}
        options={(['system', 'light', 'dark'] as const).map((v) => ({
          value: v,
          label: t(`appearance.${v}`),
        }))}
        value={settings.appearance}
        onChange={(v) => {
          setSetting(db, 'appearance', v);
          applyAppearance(v);
          refresh();
        }}
      />

      <Segmented
        label={t('lock.title')}
        options={[
          { value: 'off', label: t('lock.off') },
          { value: 'on', label: t('lock.on') },
        ]}
        value={lockOn ? 'on' : 'off'}
        onChange={(v) => void changeLock(v === 'on')}
      />

      <View style={{ gap: theme.values.s3 }}>
        <Text variant="label" accessibilityRole="header">
          {t('payments.title')}
        </Text>
        <Field
          label={t('payments.name')}
          placeholder={t('payments.namePlaceholder')}
          value={name}
          onChangeText={setName}
          onBlur={saveName}
          onSubmitEditing={saveName}
          autoCapitalize="words"
          returnKeyType="done"
        />
        {settings.currency === 'INR' ? (
          <Field
            label={t('payments.upiId')}
            placeholder="name@okaxis"
            value={upiId}
            onChangeText={setUpiId}
            onBlur={saveUpi}
            onSubmitEditing={saveUpi}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            returnKeyType="done"
            hint={t('payments.upiHelp')}
            error={upiError}
          />
        ) : null}
      </View>

      <View style={{ gap: theme.values.s3 }}>
        <Text variant="label" accessibilityRole="header">
          {t('homeHelp.title')}
        </Text>
        <Text>{t('homeHelp.paidLeaves')}</Text>
        <View style={[styles.stepper, { gap: theme.values.s3 }]}>
          <Button
            variant="line"
            label="−"
            accessibilityLabel={t('homeHelp.less')}
            disabled={settings.paidLeaves <= 0}
            onPress={() => changeLeaves(-1)}
          />
          <Text variant="body" style={styles.count} accessibilityLiveRegion="polite">
            {settings.paidLeaves}
          </Text>
          <Button
            variant="line"
            label="+"
            accessibilityLabel={t('homeHelp.more')}
            disabled={settings.paidLeaves >= 10}
            onPress={() => changeLeaves(1)}
          />
        </View>
        <Text variant="small" color="muted">
          {t('homeHelp.paidLeavesHelp')}
        </Text>
      </View>

      <View style={{ gap: theme.values.s2 }}>
        <Text variant="label" accessibilityRole="header">
          {t('about.title')}
        </Text>
        <Text variant="small" color="muted">
          {t('about.local')}
        </Text>
        <Text variant="small" color="muted">
          {t('about.version', { version: Constants.expoConfig?.version ?? '0.0.0' })}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center' },
  count: { minWidth: 32, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
