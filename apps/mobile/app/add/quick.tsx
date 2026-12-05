// Quick add (ADR 0015): type a phrase in English, Hindi or Hinglish, see what we understood,
// tap a line to fix it in the template form, or save straight away.

import { instantToLocal, itemFromTemplate, parseQuickAdd, type FieldValue } from '@munshi/core';
import { getTemplate, templates } from '@munshi/templates';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { useDb } from '@/db';
import { date, deviceTimeZone, locale, rupees } from '@/lib/format';
import { saveItem } from '@/lib/saveItem';
import { useNow } from '@/lib/useNow';
import { Button, Field, Row, Text, useTheme } from '@munshi/ui';

/** Below this, a line says "check this" so a shaky guess is never saved unnoticed. */
const SURE = 0.6;

export default function QuickAdd() {
  const { text: initial } = useLocalSearchParams<{ text?: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { db, ctx } = useDb();
  const lang = locale();
  const tz = deviceTimeZone();
  const now = useNow();
  const local = instantToLocal(now, tz);
  const [phrase, setPhrase] = useState(initial ?? '');
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  const result = useMemo(
    () =>
      phrase.trim() ? parseQuickAdd(phrase, { today: local.date, now: local.time, tz, templates }) : null,
    [phrase, local.date, local.time, tz],
  );
  const template = result?.templateId ? getTemplate(result.templateId) : undefined;
  const draft = useMemo(() => {
    if (!template || !result) return null;
    const r = itemFromTemplate(template, result.fields, { tz, locale: lang, today: local.date });
    return r.ok ? r.value : null;
  }, [template, result, tz, lang, local.date]);

  const openForm = () => {
    if (!template || !result) {
      router.replace({ pathname: '/add', params: { q: phrase.trim() } });
      return;
    }
    router.push({
      pathname: '/add/[templateId]',
      params: { templateId: template.id, values: JSON.stringify(result.fields) },
    });
  };

  const save = async () => {
    if (!template || !draft) return openForm();
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      const item = await saveItem(db, ctx, template, draft);
      router.dismissTo(`/item/${item.id}`);
    } catch (e) {
      Alert.alert(t('form.saveFailed'), String(e));
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  const sure = (key: string | undefined) =>
    key === undefined || (result?.confidence[key] ?? 1) >= SURE ? undefined : t('quick.check');
  const keyOf = (pred: (f: { type: string; role?: string }) => boolean) =>
    template?.fields.find((f) => pred(f) && result?.fields[f.key] !== undefined)?.key;

  const lines: { label: string; value: string; check?: string }[] = [];
  if (result) {
    lines.push({
      label: t('quick.template'),
      value: template ? template.name[lang] : t('quick.noTemplate'),
      check: template ? sure('templateId') : undefined,
    });
    if (result.date)
      lines.push({
        label: t('quick.date'),
        value: date(result.date),
        check: sure(keyOf((f) => f.role === 'primaryDate')),
      });
    if (result.time)
      lines.push({
        label: t('quick.time'),
        value: result.time,
        check: sure(keyOf((f) => f.type === 'time')),
      });
    if (result.amountPaise !== null)
      lines.push({
        label: t('quick.amount'),
        value: rupees(result.amountPaise),
        check: sure(keyOf((f) => f.type === 'money')),
      });
    if (result.person) lines.push({ label: t('quick.person'), value: result.person });
    if (result.title) lines.push({ label: t('quick.label'), value: result.title });
  }

  const value = (v: FieldValue | undefined) => v !== undefined && v !== null && v !== '';
  const missing = template?.fields.some((f) => f.required && !value(result?.fields[f.key])) ?? true;

  return (
    <Screen
      title={t('quick.title')}
      onBack={() => router.back()}
      footer={
        <Button
          variant="solid"
          label={template && !missing && draft ? t('common.save') : t('quick.fillRest')}
          disabled={saving || !result}
          onPress={save}
        />
      }>
      <Field
        label={t('quick.inputLabel')}
        placeholder={t('quick.placeholder')}
        hint={t('quick.hint')}
        value={phrase}
        onChangeText={setPhrase}
        autoFocus
        multiline
      />

      {result ? (
        <View style={{ gap: theme.values.s1 }}>
          <Text variant="label">{t('quick.understood')}</Text>
          {lines.map((line) => (
            <Row
              key={line.label}
              title={line.value}
              meta={line.check ? `${line.label} · ${line.check}` : line.label}
              metaColor={line.check ? 'danger' : 'muted'}
              accessibilityHint={t('quick.tapToChange')}
              onPress={openForm}
            />
          ))}
          <Text variant="small" color="muted">
            {t('quick.tapToChange')}
          </Text>
        </View>
      ) : null}

      <Button
        variant="ghost"
        label={t('quick.pickTemplate')}
        onPress={() => router.replace({ pathname: '/add', params: { q: phrase.trim() } })}
      />
    </Screen>
  );
}
