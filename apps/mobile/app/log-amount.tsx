import { money, toIso, type Paise } from '@munshi/core';
import { addLogEntry, getItem } from '@munshi/db';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/Screen';
import { useDb } from '@/db';
import { currencySymbol, rupees } from '@/lib/format';
import { answer, replan } from '@/services/planner';
import { Button, Field, Text } from '@munshi/ui';

type Params = {
  itemId: string;
  kind: 'paid' | 'received' | 'advance';
  /** The occurrence this answers. Without it the amount is a part payment that leaves it open. */
  on?: string;
  /** What is still owed. A part payment that reaches it closes the occurrence. */
  outstanding?: string;
  /** Start with an empty amount instead of the item's usual one. */
  blank?: string;
  /** Count the amount against this day (salary paid for last month) without answering it. */
  forDay?: string;
};

/** Paid a bill at a different amount, or got part of a loan back. */
export default function LogAmountScreen() {
  const { t } = useTranslation();
  const { db, ctx } = useDb();
  const { itemId, kind, on, outstanding, blank, forDay } = useLocalSearchParams<Params>();
  const [item] = useState(() => getItem(db, itemId));
  const owed = outstanding ? (Number(outstanding) as Paise) : undefined;
  const [amount, setAmount] = useState(() =>
    !blank && owed === undefined && item?.amountPaise != null
      ? money.toDecimalString(money.paise(item.amountPaise)).replace(/\.00$/, '')
      : '',
  );
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!item) return null;

  const save = async () => {
    const parsed = money.parse(amount);
    if (!parsed.ok || parsed.value <= 0) return setError(t('form.invalid'));
    if (owed !== undefined && parsed.value > owed)
      return setError(t('amount.tooMuch', { amount: rupees(owed) }));
    setSaving(true);
    const entry = {
      itemId,
      occurredAt: toIso(Date.now()),
      kind,
      amountPaise: parsed.value,
      note: note.trim() || null,
    };
    try {
      const closes = owed === undefined || parsed.value >= owed;
      if (on && closes) await answer(db, ctx, { ...entry, occurrenceOn: on });
      else {
        addLogEntry(db, ctx, { ...entry, occurrenceOn: forDay ?? null });
        await replan(db);
      }
      router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      eyebrow={item.title}
      title={t(
        kind === 'advance'
          ? 'amount.advanceTitle'
          : owed === undefined
            ? 'amount.paidTitle'
            : kind === 'received'
              ? 'amount.partTitle'
              : 'amount.partPaidTitle',
      )}
      onBack={() => router.back()}
      footer={<Button variant="solid" label={t('common.save')} disabled={saving} onPress={save} />}>
      {owed !== undefined ? (
        <Text color="muted">{t('amount.stillOwed', { amount: rupees(owed) })}</Text>
      ) : null}
      <Field
        label={t('amount.amount')}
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
      <Field label={t('amount.note')} value={note} onChangeText={setNote} />
    </Screen>
  );
}
