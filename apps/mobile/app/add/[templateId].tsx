import {
  activeFields,
  fireInstant,
  instantToLocal,
  itemFromTemplate,
  money,
  nextOccurrence,
  type FieldValue,
  type ItemDraft,
  type Paise,
  type TemplateField,
} from '@munshi/core';
import { createItem, getItem, insertRow, updateItem } from '@munshi/db';
import { getTemplate } from '@munshi/templates';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';

import { PickerField } from '@/components/PickerField';
import { Screen } from '@/components/Screen';
import { useDb } from '@/db';
import { date, deviceTimeZone, locale, rupees } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { requestAlarmPermission } from '@/services/alarms';
import { lastAlarmError, replan } from '@/services/planner';
import { Button, Chip, ChipGroup, Field, Text, useTheme } from '@munshi/ui';

type Raw = Record<string, string>;

const SUPPORTED = new Set([
  'text',
  'number',
  'money',
  'date',
  'time',
  'person',
  'phone',
  'upi_id',
  'select',
  'multiline',
  'odometer',
]);

function toValues(fields: TemplateField[], raw: Raw): { values: Record<string, FieldValue>; bad: string[] } {
  const values: Record<string, FieldValue> = {};
  const bad: string[] = [];
  for (const f of fields) {
    const r = (raw[f.key] ?? '').trim();
    if (!r) continue;
    if (f.type === 'money') {
      const p = money.parse(r);
      if (p.ok) values[f.key] = p.value;
      else bad.push(f.key);
    } else if (f.type === 'number' || f.type === 'odometer') {
      const n = Number(r);
      if (Number.isFinite(n)) values[f.key] = n;
      else bad.push(f.key);
    } else values[f.key] = r;
  }
  return { values, bad };
}

function fromValues(fields: TemplateField[], values: Record<string, FieldValue>): Raw {
  const raw: Raw = {};
  for (const f of fields) {
    const v = values[f.key];
    if (v === undefined || v === null) continue;
    raw[f.key] =
      f.type === 'money' && typeof v === 'number'
        ? money.toDecimalString(v as Paise).replace(/\.00$/, '')
        : String(v);
  }
  return raw;
}

export default function ItemForm() {
  const { templateId, itemId } = useLocalSearchParams<{ templateId: string; itemId?: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { db, ctx } = useDb();
  const lang = locale();
  const tz = deviceTimeZone();
  const template = getTemplate(templateId);
  const existing = itemId ? getItem(db, itemId) : undefined;
  const fields = useMemo(
    () => (template ? activeFields(template).filter((f) => SUPPORTED.has(f.type)) : []),
    [template],
  );
  const [raw, setRaw] = useState<Raw>(() => (existing ? fromValues(fields, existing.fields) : {}));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const now = useNow();
  const today = instantToLocal(now, tz).date;
  const set = (key: string) => (value: string) => {
    setRaw((r) => ({ ...r, [key]: value }));
    setErrors((e) => ({ ...e, [key]: '' }));
  };

  const build = (): { draft?: ItemDraft; errors: Record<string, string> } => {
    if (!template) return { errors: {} };
    const { values, bad } = toValues(fields, raw);
    const errs: Record<string, string> = {};
    for (const k of bad) errs[k] = t('form.invalid');
    for (const f of fields)
      if (f.required && values[f.key] === undefined && !errs[f.key]) errs[f.key] = t('form.required');
    if (Object.keys(errs).length) return { errors: errs };
    const r = itemFromTemplate(template, values, { tz, locale: lang, today });
    if (!r.ok) {
      const key = r.detail?.split(':')[0];
      return {
        errors:
          key && fields.some((f) => f.key === key) ? { [key]: t('form.invalid') } : { _: t('form.invalid') },
      };
    }
    return { draft: r.value, errors: {} };
  };

  // "We'll remind you": the next occurrence's alerts that are still ahead.
  const preview = useMemo(() => {
    const { draft } = build();
    if (!draft) return [];
    const next = nextOccurrence(draft.schedule, today);
    if (!next) return [];
    return draft.alertRules
      .map((rule) => ({ rule, at: fireInstant(next, rule, tz) }))
      .filter((a) => a.at > now)
      .map(({ rule, at }) => {
        const local = instantToLocal(at, tz);
        return `${date(local.date)} · ${local.time} · ${t(`level.${rule.level}`)}`;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw, lang]);

  if (!template) {
    return (
      <Screen title={t('form.unknown')} onBack={() => router.back()}>
        <Text color="muted">{templateId}</Text>
      </Screen>
    );
  }

  const save = async () => {
    const { draft, errors: errs } = build();
    setErrors(errs);
    if (!draft) return;
    setSaving(true);
    try {
      const personField = fields.find((f) => f.type === 'person');
      const personName = personField ? draft.fields[personField.key] : undefined;
      if (typeof personName === 'string' && personName) {
        if (existing?.personId && existing.fields[personField!.key] === personName)
          draft.personId = existing.personId;
        else {
          const person = insertRow(db, ctx, 'people', {
            name: personName,
            relation: template.pack === 'home_help' ? 'home_help' : 'other',
            phone: null,
            upiId: null,
            userId: null,
          });
          draft.personId = person.id;
        }
      }
      const item = existing
        ? updateItem(db, ctx, existing.id, {
            title: draft.title,
            fields: draft.fields,
            schedule: draft.schedule,
            amountPaise: draft.amountPaise,
            personId: draft.personId,
          })
        : createItem(db, ctx, draft);
      await requestAlarmPermission().catch(() => false);
      await replan(db).catch(() =>
        Alert.alert(
          t('form.alarmFailedTitle'),
          `${t('form.alarmFailedBody')}\n\n${lastAlarmError?.message ?? ''}`,
        ),
      );
      router.dismissTo(`/item/${item.id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      eyebrow={template.name[lang]}
      title={existing ? t('form.editTitle') : t('form.newTitle')}
      onBack={() => router.back()}
      footer={<Button variant="solid" label={t('common.save')} disabled={saving} onPress={save} />}>
      {fields.map((f) => {
        const label = f.required ? f.label[lang] : `${f.label[lang]} ${t('form.optional')}`;
        const value = raw[f.key] ?? '';
        const error = errors[f.key] || undefined;
        if (f.type === 'date' || f.type === 'time')
          return (
            <PickerField
              key={f.key}
              label={label}
              mode={f.type}
              value={value}
              placeholder={t(f.type === 'date' ? 'form.pickDate' : 'form.pickTime')}
              error={error}
              onChange={set(f.key)}
            />
          );
        if (f.type === 'select')
          return (
            <View key={f.key} style={{ gap: theme.values.s1 }}>
              <Text variant="label">{label}</Text>
              <ChipGroup>
                {(f.options ?? []).map((o) => (
                  <Chip
                    key={o.value}
                    label={o.label[lang]}
                    selected={value === o.value}
                    onPress={() => set(f.key)(o.value)}
                  />
                ))}
              </ChipGroup>
              {error ? (
                <Text variant="small" color="danger">
                  {error}
                </Text>
              ) : null}
            </View>
          );
        return (
          <Field
            key={f.key}
            label={label}
            value={value}
            onChangeText={set(f.key)}
            error={error}
            placeholder={f.placeholder}
            prefix={f.type === 'money' ? '₹' : undefined}
            multiline={f.type === 'multiline'}
            autoCapitalize={f.type === 'upi_id' ? 'none' : 'sentences'}
            keyboardType={
              f.type === 'money'
                ? 'decimal-pad'
                : f.type === 'number' || f.type === 'odometer'
                  ? 'numeric'
                  : f.type === 'phone'
                    ? 'phone-pad'
                    : f.type === 'upi_id'
                      ? 'email-address'
                      : 'default'
            }
          />
        );
      })}

      {errors._ ? <Text color="danger">{errors._}</Text> : null}

      <View style={{ gap: theme.values.s2 }}>
        <Text variant="label">{t('form.remindYou')}</Text>
        {preview.length > 0 ? (
          preview.map((line) => <Text key={line}>{line}</Text>)
        ) : (
          <Text color="muted">{t('form.remindHint')}</Text>
        )}
        {template.money && raw[template.money.from] ? (
          <Text variant="small" color="muted">
            {(() => {
              const p = money.parse(raw[template.money!.from]!);
              return p.ok
                ? t(template.money!.direction === 'pay' ? 'form.youPay' : 'form.youGet', {
                    amount: rupees(p.value),
                  })
                : '';
            })()}
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}
