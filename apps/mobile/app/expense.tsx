import { money, toIso } from '@munshi/core';
import { addExpense, expenseDate, getBudget, logEntries, undoLogEntry, type LogEntry } from '@munshi/db';
import { and, desc, eq, gte, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/Screen';
import { useDb } from '@/db';
import { currencySymbol, date, deviceTimeZone, rupees } from '@/lib/format';
import { Button, Chip, ChipGroup, Field, Row, Text } from '@munshi/ui';

/** Quick expense against one part of the salary plan. */
export default function ExpenseScreen() {
  const { t } = useTranslation('money');
  const { t: tc } = useTranslation();
  const { db, ctx } = useDb();
  const params = useLocalSearchParams<{ partId?: string }>();
  const [parts] = useState(() => getBudget(db)?.parts ?? []);
  const [partId, setPartId] = useState(params.partId ?? parts[0]?.id ?? null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const monthStart = (() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
  })();
  const { data: spent } = useLiveQuery(
    db
      .select()
      .from(logEntries)
      .where(
        and(
          eq(logEntries.kind, 'expense'),
          eq(logEntries.partId, partId ?? ''),
          gte(logEntries.occurredAt, monthStart),
          isNull(logEntries.deletedAt),
        ),
      )
      .orderBy(desc(logEntries.occurredAt))
      .limit(30),
    [partId, monthStart],
  );

  const remove = (e: LogEntry) =>
    Alert.alert(t('plan.removeExpense'), rupees(e.amountPaise ?? 0), [
      { text: tc('common.cancel'), style: 'cancel' },
      { text: tc('common.delete'), style: 'destructive', onPress: () => undoLogEntry(db, ctx, e.id) },
    ]);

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
      {spent.length > 0 ? <Text variant="label">{t('plan.spentThisMonth')}</Text> : null}
      {(spent as LogEntry[]).map((e) => (
        <Row
          key={e.id}
          title={e.note ?? rupees(e.amountPaise ?? 0)}
          meta={date(expenseDate(e, deviceTimeZone()))}
          trailing={e.note ? rupees(e.amountPaise ?? 0) : undefined}
          onPress={() => remove(e)}
        />
      ))}
    </Screen>
  );
}
