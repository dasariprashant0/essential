import { money, toIso } from '@munshi/core';
import { addExpense, getBudget } from '@munshi/db';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/Screen';
import { useDb } from '@/db';
import { currencySymbol } from '@/lib/format';
import { Button, Chip, ChipGroup, Field, Text } from '@munshi/ui';

/** Quick expense against one part of the salary plan. */
export default function ExpenseScreen() {
  const { t } = useTranslation('money');
  const { db, ctx } = useDb();
  const params = useLocalSearchParams<{ partId?: string }>();
  const [parts] = useState(() => getBudget(db)?.parts ?? []);
  const [partId, setPartId] = useState(params.partId ?? parts[0]?.id ?? null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const parsed = money.parse(amount);
    if (!parsed.ok || parsed.value <= 0) return setError(t('plan.amountInvalid'));
    if (!partId) return;
    addExpense(db, ctx, {
      partId,
      amountPaise: parsed.value,
      occurredAt: toIso(Date.now()),
      note: note.trim() || null,
    });
    router.back();
  };

  return (
    <Screen
      title={t('plan.expenseTitle')}
      onBack={() => router.back()}
      footer={
        <Button
          variant="solid"
          label={
            parts.find((p) => p.id === partId)?.role === 'savings'
              ? t('plan.saveToSavings')
              : t('plan.saveExpense')
          }
          onPress={save}
          disabled={!partId}
        />
      }>
      {parts.length === 0 ? <Text color="muted">{t('plan.noParts')}</Text> : null}
      <Field
        label={t('plan.amount')}
        prefix={currencySymbol()}
        value={amount}
        onChangeText={(v) => {
          setAmount(v);
          setError(null);
        }}
        keyboardType="decimal-pad"
        autoFocus
        error={error ?? undefined}
      />
      <Text variant="label">{t('plan.fromPart')}</Text>
      <ChipGroup>
        {parts.map((p) => (
          <Chip key={p.id} label={p.name} selected={p.id === partId} onPress={() => setPartId(p.id)} />
        ))}
      </ChipGroup>
      <Field
        label={t('plan.note')}
        placeholder={t('plan.notePlaceholder')}
        value={note}
        onChangeText={setNote}
      />
    </Screen>
  );
}
