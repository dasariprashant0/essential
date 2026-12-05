import {
  formatPercent,
  money,
  parsePercent,
  plannedFor,
  STARTER_PLANS,
  type PartRole,
  type StarterId,
} from '@munshi/core';
import {
  addPart,
  deletePart,
  getBudget,
  partExpenseCount,
  saveIncome,
  updatePart,
  type BudgetPartRow,
} from '@munshi/db';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';

import { PickerField } from '@/components/PickerField';
import { Screen } from '@/components/Screen';
import { useDb } from '@/db';
import { currencySymbol, rupees } from '@/lib/format';
import { Button, Chip, ChipGroup, Field, Row, Segmented, Text, useTheme } from '@munshi/ui';

const ROLES: PartRole[] = ['needs', 'wants', 'savings', 'other'];
const STARTERS: StarterId[] = ['balanced', 'saver', 'household'];

type Draft = {
  id: string | null;
  name: string;
  share: 'amount' | 'percent';
  value: string;
  role: PartRole;
  target: string;
  targetOn: string;
};
const EMPTY: Draft = {
  id: null,
  name: '',
  share: 'amount',
  value: '',
  role: 'needs',
  target: '',
  targetOn: '',
};

/** Salary plan: income, payday and the parts it is split into (ADR 0018). */
export default function PlanScreen() {
  const { t } = useTranslation('money');
  const { t: tc } = useTranslation();
  const theme = useTheme();
  const { db, ctx } = useDb();
  const [found, setFound] = useState(() => getBudget(db));
  const reload = useCallback(() => setFound(getBudget(db)), [db]);
  const [income, setIncome] = useState(() =>
    found ? money.toDecimalString(money.paise(found.budget.incomePaise)).replace(/\.00$/, '') : '',
  );
  const [payDay, setPayDay] = useState(() => String(found?.budget.payDay ?? 1));
  const [incomeError, setIncomeError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);

  const incomePaise = found ? money.paise(found.budget.incomePaise) : null;

  const saveIncomeNow = (): string | null => {
    const parsed = money.parse(income);
    const day = Number(payDay);
    // 0 is allowed: between jobs, the plan still tracks what goes out.
    if (!parsed.ok || parsed.value < 0) {
      setIncomeError(t('plan.amountInvalid'));
      return null;
    }
    if (!Number.isInteger(day) || day < 1 || day > 31) {
      setIncomeError(t('plan.payDayInvalid'));
      return null;
    }
    setIncomeError(null);
    const b = saveIncome(db, ctx, { incomePaise: parsed.value, payDay: day });
    reload();
    return b.id;
  };

  const applyStarter = (id: StarterId) => {
    const budgetId = found?.budget.id ?? saveIncomeNow();
    if (!budgetId) return;
    for (const p of STARTER_PLANS[id])
      addPart(db, ctx, budgetId, {
        name: t(`plan.starter.parts.${p.key}`),
        role: p.role,
        share: 'percent',
        amountPaise: null,
        percentBp: p.percentBp,
      });
    reload();
  };

  const edit = (p: BudgetPartRow) =>
    setDraft({
      id: p.id,
      name: p.name,
      share: p.share,
      role: p.role,
      target: p.targetPaise ? money.toDecimalString(money.paise(p.targetPaise)).replace(/\.00$/, '') : '',
      targetOn: p.targetOn ?? '',
      value:
        p.share === 'percent'
          ? String((p.percentBp ?? 0) / 100)
          : money.toDecimalString(money.paise(p.amountPaise ?? 0)).replace(/\.00$/, ''),
    });

  const saveDraft = () => {
    if (!draft) return;
    const budgetId = found?.budget.id ?? saveIncomeNow();
    if (!budgetId) return;
    if (!draft.name.trim()) return setDraftError(t('plan.nameMissing'));
    let amountPaise: number | null = null;
    let percentBp: number | null = null;
    if (draft.share === 'percent') {
      percentBp = parsePercent(draft.value);
      if (percentBp === null) return setDraftError(t('plan.percentInvalid'));
    } else {
      const parsed = money.parse(draft.value);
      if (!parsed.ok || parsed.value <= 0) return setDraftError(t('plan.amountInvalid'));
      amountPaise = parsed.value;
    }
    let targetPaise: number | null = null;
    let targetOn: string | null = null;
    if (draft.role === 'savings' && draft.target.trim()) {
      const parsed = money.parse(draft.target);
      if (!parsed.ok || parsed.value <= 0) return setDraftError(t('plan.amountInvalid'));
      targetPaise = parsed.value;
      targetOn = draft.targetOn || null;
    }
    const values = {
      name: draft.name.trim(),
      role: draft.role,
      share: draft.share,
      amountPaise,
      percentBp,
      targetPaise,
      targetOn,
    };
    if (draft.id) updatePart(db, ctx, draft.id, values);
    else addPart(db, ctx, budgetId, values);
    setDraft(null);
    setDraftError(null);
    reload();
  };

  const remove = (id: string) =>
    Alert.alert(t('plan.deleteTitle'), t('plan.deleteBody', { count: partExpenseCount(db, id) }), [
      { text: tc('common.cancel'), style: 'cancel' },
      {
        text: tc('common.delete'),
        style: 'destructive',
        onPress: () => {
          deletePart(db, ctx, id);
          setDraft(null);
          reload();
        },
      },
    ]);

  const parts = found?.parts ?? [];
  const planned = incomePaise === null ? 0 : parts.reduce((n, p) => n + plannedFor(incomePaise, p), 0);

  return (
    <Screen title={t('plan.title')} onBack={() => router.back()}>
      <Text color="muted">{t('plan.help')}</Text>

      <View style={{ gap: theme.values.s3 }}>
        <Field
          label={t('plan.incomeLabel')}
          prefix={currencySymbol()}
          value={income}
          onChangeText={setIncome}
          onBlur={() => income && void saveIncomeNow()}
          keyboardType="decimal-pad"
          placeholder="80,000"
          hint={t('plan.incomeHint')}
          error={incomeError ?? undefined}
        />
        <Field
          label={t('plan.payDay')}
          value={payDay}
          onChangeText={setPayDay}
          onBlur={() => income && void saveIncomeNow()}
          keyboardType="number-pad"
          maxLength={2}
          hint={t('plan.payDayHint')}
        />
      </View>

      {incomePaise !== null ? (
        <Text variant="small" color={planned > incomePaise ? 'danger' : 'muted'}>
          {planned > incomePaise
            ? t('plan.overPlanned', { amount: rupees(planned - incomePaise) })
            : t('plan.unplanned', { amount: rupees(incomePaise - planned) })}
        </Text>
      ) : null}

      <View style={{ gap: theme.values.s2 }}>
        <Text variant="label" accessibilityRole="header">
          {t('plan.parts')}
        </Text>
        {parts.length === 0 ? (
          <View style={{ gap: theme.values.s2 }}>
            <Text color="muted">{t('plan.starter.help')}</Text>
            {STARTERS.map((s) => (
              <Row
                key={s}
                title={t(`plan.starter.${s}.title`)}
                meta={t(`plan.starter.${s}.meta`)}
                trailing="›"
                onPress={() => applyStarter(s)}
              />
            ))}
          </View>
        ) : (
          parts.map((p) => (
            <Row
              key={p.id}
              title={p.name}
              meta={`${t(`plan.roles.${p.role}`)}${p.share === 'percent' ? ` · ${formatPercent(p.percentBp ?? 0)}` : ''}`}
              trailing={incomePaise === null ? undefined : rupees(plannedFor(incomePaise, p))}
              onPress={() => edit(p)}
            />
          ))
        )}
      </View>

      {draft ? (
        <View
          style={{
            gap: theme.values.s3,
            borderWidth: 1,
            borderColor: theme.colors.rule,
            padding: theme.values.s4,
          }}>
          <Field
            label={t('plan.partName')}
            placeholder={t('plan.partNamePlaceholder')}
            value={draft.name}
            onChangeText={(name) => setDraft({ ...draft, name })}
            autoCapitalize="sentences"
          />
          <Segmented
            label={t('plan.shareLabel')}
            options={[
              { value: 'amount', label: t('plan.shareAmount') },
              { value: 'percent', label: t('plan.sharePercent') },
            ]}
            value={draft.share}
            onChange={(share) => setDraft({ ...draft, share, value: '' })}
          />
          <Field
            label={draft.share === 'percent' ? t('plan.percent') : t('plan.amount')}
            prefix={draft.share === 'percent' ? undefined : currencySymbol()}
            value={draft.value}
            onChangeText={(value) => {
              setDraft({ ...draft, value });
              setDraftError(null);
            }}
            keyboardType="decimal-pad"
            placeholder={draft.share === 'percent' ? '20' : '5,000'}
            error={draftError ?? undefined}
          />
          <Text variant="label">{t('plan.roleLabel')}</Text>
          <ChipGroup>
            {ROLES.map((r) => (
              <Chip
                key={r}
                label={t(`plan.roles.${r}`)}
                selected={draft.role === r}
                onPress={() => setDraft({ ...draft, role: r })}
              />
            ))}
          </ChipGroup>
          {draft.role === 'savings' ? (
            <View style={{ gap: theme.values.s3 }}>
              <Text variant="small" color="muted">
                {t('plan.goalHelp')}
              </Text>
              <Field
                label={t('plan.goalTarget')}
                prefix={currencySymbol()}
                value={draft.target}
                onChangeText={(target) => setDraft({ ...draft, target })}
                keyboardType="decimal-pad"
                placeholder="1,00,000"
              />
              <PickerField
                label={t('plan.goalBy')}
                mode="date"
                value={draft.targetOn}
                placeholder={tc('form.pickDate')}
                onChange={(targetOn) => setDraft({ ...draft, targetOn })}
              />
            </View>
          ) : null}
          <Button variant="solid" label={tc('common.save')} onPress={saveDraft} />
          {draft.id ? (
            <Button variant="danger" label={tc('common.delete')} onPress={() => remove(draft.id!)} />
          ) : null}
          <Button variant="ghost" label={tc('common.cancel')} onPress={() => setDraft(null)} />
        </View>
      ) : (
        <Button label={t('plan.addPart')} onPress={() => setDraft(EMPTY)} />
      )}
    </Screen>
  );
}
