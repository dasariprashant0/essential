import {
  activeFields,
  addDays,
  fireInstant,
  instantToLocal,
  itemFromTemplate,
  money,
  nextOccurrence,
  tuneAlerts,
  type Loudness,
  type FieldValue,
  type ItemDraft,
  type Paise,
  type TemplateField,
} from '@munshi/core';
import { getItem } from '@munshi/db';
import { getTemplate } from '@munshi/templates';
import { useLocalSearchParams, useNavigation, usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';

import { PickerField } from '@/components/PickerField';
import { Screen } from '@/components/Screen';
import { useDb } from '@/db';
import { currencySymbol, date, deviceTimeZone, locale, rupees } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { saveItem } from '@/lib/saveItem';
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

function prefill(json: string | undefined): Record<string, FieldValue> {
  if (!json) return {};
  try {
    const parsed: unknown = JSON.parse(json);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, FieldValue>)
      : {};
  } catch {
    return {};
  }
}

export default function ItemForm() {
  // `values` prefills a new item: JSON of field values, as quick add sends them.
  // `back` returns to the caller after saving (onboarding) instead of opening the new item.
  const { templateId, itemId, values, back } = useLocalSearchParams<{
    templateId: string;
    itemId?: string;
    values?: string;
    back?: string;
  }>();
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
  const [raw, setRaw] = useState<Raw>(() =>
    existing ? fromValues(fields, existing.fields) : fromValues(fields, prefill(values)),
  );
  // Every item can carry a note; templates that already ask for one keep theirs.
  const ownNote = fields.some((f) => f.type === 'multiline');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [loudness, setLoudness] = useState<Loudness>(() => {
    const v = existing?.fields._loudness;
    return v === 'quiet' || v === 'loud' ? v : 'usual';
  });
  const [earlier, setEarlier] = useState<number>(() =>
    typeof existing?.fields._earlier === 'number' ? existing.fields._earlier : 0,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  // A second tap lands before React re-renders with `saving`, so guard with a ref too.
  const inFlight = useRef(false);

  // Leaving with typed changes asks first; a save or an untouched form leaves quietly.
  const navigation = useNavigation();
  const [initial] = useState(() => JSON.stringify({ raw, notes, loudness, earlier }));
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const dirty = !!template && !leaving && JSON.stringify({ raw, notes, loudness, earlier }) !== initial;
  usePreventRemove(dirty, ({ data }) =>
    Alert.alert(t('form.discardTitle'), undefined, [
      { text: t('form.keepEditing'), style: 'cancel' },
      { text: t('form.discard'), style: 'destructive', onPress: () => navigation.dispatch(data.action) },
    ]),
  );
  // After a save, navigate once the guard has been lifted by the re-render.
  useEffect(() => {
    if (leaving) leaving();
  }, [leaving]);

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
    // The person's own say over reminders rides along in the fields, so an edit keeps it.
    const draft: ItemDraft = {
      ...r.value,
      alertRules: tuneAlerts(r.value.alertRules, { loudness, earlierDays: earlier }),
      fields: {
        ...r.value.fields,
        ...(loudness !== 'usual' ? { _loudness: loudness } : {}),
        ...(earlier > 0 ? { _earlier: earlier } : {}),
      },
    };
    return { draft, errors: {} };
  };

  // "We'll remind you": the next occurrence's alerts that are still ahead.
  const preview = useMemo((): string[] | 'passed' => {
    const { draft } = build();
    if (!draft) return [];
    const next = nextOccurrence(draft.schedule, today);
    if (!next) return 'passed';
    const ahead = (occ: NonNullable<typeof next>) =>
      draft.alertRules.map((rule) => ({ rule, at: fireInstant(occ, rule, tz) })).filter((a) => a.at > now);
    // Today's time already gone on something that repeats: show the next one instead.
    let upcoming = ahead(next);
    const later = upcoming.length === 0 ? nextOccurrence(draft.schedule, addDays(today, 1)) : undefined;
    if (later && draft.schedule.kind !== 'once' && draft.schedule.kind !== 'expiry') upcoming = ahead(later);
    const lines = upcoming.map(({ rule, at }) => {
      const local = instantToLocal(at, tz);
      return `${date(local.date)} · ${local.time} · ${t(`level.${rule.level}`)}`;
    });
    return lines.length > 0 || draft.alertRules.length === 0 ? lines : 'passed';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw, lang, loudness, earlier]);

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
    if (!draft || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      const item = await saveItem(db, ctx, template, draft, existing, ownNote ? undefined : notes);
      setLeaving(() => () => (back ? router.back() : router.dismissTo(`/item/${item.id}`)));
    } catch (e) {
      Alert.alert(t('form.saveFailed'), String(e));
    } finally {
      inFlight.current = false;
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
              clearLabel={f.required ? undefined : t('form.clear')}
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
                    // Tapping the chosen option again clears an optional choice.
                    onPress={() => set(f.key)(value === o.value && !f.required ? '' : o.value)}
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
            prefix={f.type === 'money' ? currencySymbol() : undefined}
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

      {ownNote ? null : (
        <Field
          label={`${t('item.notes')} ${t('form.optional')}`}
          value={notes}
          onChangeText={setNotes}
          multiline
        />
      )}

      {errors._ ? <Text color="danger">{errors._}</Text> : null}

      <View style={{ gap: theme.values.s2 }}>
        <Text variant="label">{t('form.remindYou')}</Text>
        {preview === 'passed' ? (
          <Text color="danger">{t('form.passed')}</Text>
        ) : preview.length > 0 ? (
          preview.map((line) => <Text key={line}>{line}</Text>)
        ) : (
          <Text color="muted">{t('form.remindHint')}</Text>
        )}
        <ChipGroup>
          {(['usual', 'quiet', 'loud'] as const).map((l) => (
            <Chip
              key={l}
              label={t(`form.loudness.${l}`)}
              selected={loudness === l}
              onPress={() => setLoudness(l)}
            />
          ))}
        </ChipGroup>
        <ChipGroup>
          {[0, 1, 3, 7, 30].map((d) => (
            <Chip
              key={d}
              label={d === 0 ? t('form.earlierNone') : t('form.earlier', { count: d })}
              selected={earlier === d}
              onPress={() => setEarlier(d)}
            />
          ))}
        </ChipGroup>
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
