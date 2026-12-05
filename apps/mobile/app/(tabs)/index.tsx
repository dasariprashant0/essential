import { agenda, instantToLocal, type AgendaEntry } from '@munshi/core';
import { acknowledgeMissed, alerts, type Item } from '@munshi/db';
import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { getTemplate } from '@munshi/templates';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/Screen';
import { useBudgetMonth } from '@/hooks/useBudgetMonth';
import { useMoneyMonth } from '@/hooks/useMoneyMonth';
import { useDb } from '@/db';
import { useAnswered, useItems } from '@/db/hooks';
import { logEntryFor, quickActions } from '@/lib/actions';
import { date, deviceTimeZone, relative, rupees } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { answer } from '@/services/planner';
import { Button, Chip, ChipGroup, Row, Text, useTheme } from '@munshi/ui';

export default function TodayScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { db, ctx } = useDb();
  const items = useItems();
  const answered = useAnswered();
  const now = useNow();
  const today = instantToLocal(now, deviceTimeZone()).date;

  const [month] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  });
  const money = useMoneyMonth(month).data;
  const budget = useBudgetMonth(month).data;
  const moneyLine = [
    money && money.totals.duePaise > 0
      ? t('today.stillDue', { amount: rupees(money.totals.duePaise) })
      : null,
    budget
      ? t('today.planLeft', {
          amount: rupees(Math.max(0, budget.plan.plannedPaise - budget.plan.spentPaise)),
        })
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // Reminders that never rang because the phone was off or the app was stopped: say so, never stay silent.
  const { data: missed } = useLiveQuery(db.select().from(alerts).where(eq(alerts.state, 'missed')));
  const missedTitles = [
    ...new Set(missed.map((a) => items.find((i) => i.id === a.itemId)?.title).filter(Boolean)),
  ].join(', ');

  const live = useMemo(() => items.filter((i) => i.status === 'active'), [items]);
  const {
    overdue,
    today: due,
    upcoming: ahead,
  } = useMemo(
    () =>
      agenda(live, answered, today, {
        aheadDays: 7,
        pastIsHistory: (i) => getTemplate(i.templateId)?.action === 'none',
      }),
    [live, answered, today],
  );
  // A daily medicine or alarm would fill the week with copies; show only its next one, and none if it is already due.
  const upcoming = useMemo(() => {
    const seen = new Set([...overdue, ...due].map((e) => e.item.id));
    return ahead.filter((e) => (seen.has(e.item.id) ? false : (seen.add(e.item.id), true)));
  }, [ahead, overdue, due]);
  const checkins = due.filter((e) => e.item.schedule.kind === 'daily_service');
  const needsYou = [...overdue, ...due.filter((e) => e.item.schedule.kind !== 'daily_service')];

  const row = (e: AgendaEntry<Item>) => {
    const template = getTemplate(e.item.templateId);
    const actions = quickActions(template, e.item);
    const when = [
      relative(e.daysAway),
      e.daysAway > 1 ? date(e.occurrence.on) : null,
      e.occurrence.at,
      e.more ? t('today.more', { count: e.more }) : null,
    ]
      .filter(Boolean)
      .join(' · ');
    const amount = e.item.amountPaise != null ? rupees(e.item.amountPaise) : undefined;
    return (
      <Row
        key={`${e.item.id}:${e.occurrence.on}`}
        title={e.item.title}
        meta={when}
        metaColor={e.daysAway < 0 ? 'danger' : 'muted'}
        trailing={amount && !e.item.title.includes(amount) ? amount : undefined}
        onPress={() => router.push(`/item/${e.item.id}`)}
        right={
          e.daysAway <= 0 && actions.length === 1 ? (
            <Button
              label={t(`log.${actions[0]!.kind}`)}
              onPress={() => answer(db, ctx, logEntryFor(e.item, e.occurrence.on, actions[0]!.kind))}
            />
          ) : undefined
        }
      />
    );
  };

  const empty = needsYou.length === 0 && checkins.length === 0 && upcoming.length === 0;

  return (
    <Screen
      eyebrow={date(today)}
      title={t('tabs.today')}
      action={
        <View style={{ flexDirection: 'row', gap: theme.values.s2 }}>
          <Button variant="ghost" label={t('today.quickAdd')} onPress={() => router.push('/add/quick')} />
          <Button variant="solid" label={t('common.add')} onPress={() => router.push('/add')} />
        </View>
      }>
      {missed.length > 0 ? (
        <View style={{ gap: theme.values.s2 }}>
          <Text color="danger">{t('today.missed', { count: missed.length })}</Text>
          {missedTitles ? <Text color="muted">{missedTitles}</Text> : null}
          <Button
            variant="line"
            label={t('today.missedSeen')}
            onPress={() => acknowledgeMissed(db, new Date().toISOString())}
          />
        </View>
      ) : null}

      {moneyLine ? (
        <Row
          title={t('today.moneyThisMonth')}
          meta={moneyLine}
          trailing="›"
          onPress={() => router.push('/money')}
        />
      ) : null}

      {needsYou.length > 0 ? (
        <View>
          <Text variant="label">{t('today.needsYou')}</Text>
          {needsYou.map(row)}
        </View>
      ) : null}

      {checkins.length > 0 ? (
        <View style={{ gap: theme.values.s3 }}>
          <Text variant="label">{t('today.checkIn')}</Text>
          {checkins.map((e) => (
            <View key={e.item.id} style={{ gap: theme.values.s2 }}>
              <Text>{e.item.title}</Text>
              <ChipGroup>
                {quickActions(getTemplate(e.item.templateId), e.item).map((a) => (
                  <Chip
                    key={a.kind}
                    label={t(`log.${a.kind}`)}
                    onPress={() => answer(db, ctx, logEntryFor(e.item, e.occurrence.on, a.kind))}
                  />
                ))}
              </ChipGroup>
            </View>
          ))}
        </View>
      ) : null}

      {upcoming.length > 0 ? (
        <View>
          <Text variant="label">{t('today.next7')}</Text>
          {upcoming.map(row)}
        </View>
      ) : null}

      {empty ? (
        <View style={{ gap: theme.values.s4 }}>
          <Text color="muted">{items.length === 0 ? t('today.start') : t('today.empty')}</Text>
          {items.length === 0 ? (
            <Button label={t('today.addFirst')} onPress={() => router.push('/add')} />
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}
