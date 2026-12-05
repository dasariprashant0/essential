import type { Month } from '@munshi/db';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useBudgetMonth } from '@/hooks/useBudgetMonth';
import { date, rupees } from '@/lib/format';
import { Button, Row, Text, useTheme } from '@munshi/ui';

/** Top of the Money tab: the salary plan for the month, or a prompt to make one. */
export function PlanCard({ month }: { month: Month }) {
  const { t } = useTranslation('money');
  const theme = useTheme();
  const router = useRouter();
  const { data, loaded } = useBudgetMonth(month);
  if (!loaded) return null;

  if (!data) {
    return (
      <View
        style={{
          gap: theme.values.s2,
          borderWidth: 1,
          borderColor: theme.colors.rule,
          padding: theme.values.s4,
        }}>
        <Text variant="label" accessibilityRole="header">
          {t('plan.title')}
        </Text>
        <Text>{t('plan.pitch')}</Text>
        <Button label={t('plan.start')} onPress={() => router.push('/plan')} />
      </View>
    );
  }

  const { plan, parts } = data;
  const byId = new Map(plan.parts.map((p) => [p.id, p]));
  return (
    <View style={{ gap: theme.values.s2 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text variant="label" accessibilityRole="header">
          {t('plan.title')}
        </Text>
        <Text variant="small" color="muted" onPress={() => router.push('/plan')} accessibilityRole="button">
          {t('plan.edit')}
        </Text>
      </View>
      <Row
        title={t('plan.income')}
        trailing={rupees(plan.incomePaise)}
        meta={
          plan.unplannedPaise === 0
            ? t('plan.allPlanned')
            : plan.unplannedPaise > 0
              ? t('plan.unplanned', { amount: rupees(plan.unplannedPaise) })
              : t('plan.overPlanned', { amount: rupees(-plan.unplannedPaise) })
        }
        metaColor={plan.unplannedPaise < 0 ? 'danger' : 'muted'}
        onPress={() => router.push('/plan')}
      />
      {parts.map((p) => {
        const row = byId.get(p.id)!;
        const goal = data.goals.get(p.id);
        if (goal) {
          return (
            <Row
              key={p.id}
              title={p.name}
              meta={
                goal.remainingPaise === 0
                  ? t('plan.goalReached', { target: rupees(p.targetPaise!) })
                  : `${t('plan.goalSaved', { saved: rupees(goal.savedPaise), target: rupees(p.targetPaise!), percent: goal.percent })}${
                      !p.targetOn
                        ? ''
                        : goal.monthsLeft === 0
                          ? ` · ${t('plan.goalLate', { amount: rupees(goal.remainingPaise), date: date(p.targetOn) })}`
                          : ` · ${t('plan.goalPerMonth', { amount: rupees(goal.perMonthPaise), date: date(p.targetOn) })}`
                    }`
              }
              metaColor={goal.remainingPaise === 0 ? 'ok' : 'muted'}
              trailing={rupees(row.plannedPaise)}
              onPress={() => router.push({ pathname: '/expense', params: { partId: p.id } })}
            />
          );
        }
        return (
          <Row
            key={p.id}
            title={p.name}
            meta={
              row.spentPaise === 0
                ? t('plan.nothingSpent')
                : row.leftPaise >= 0
                  ? t('plan.left', { left: rupees(row.leftPaise), spent: rupees(row.spentPaise) })
                  : t('plan.over', { over: rupees(-row.leftPaise), spent: rupees(row.spentPaise) })
            }
            metaColor={row.leftPaise < 0 ? 'danger' : 'muted'}
            trailing={rupees(row.plannedPaise)}
            onPress={() => router.push({ pathname: '/expense', params: { partId: p.id } })}
          />
        );
      })}
      {data.committedPaise > 0 ? (
        <Text variant="small" color="muted">
          {t('plan.committed', { amount: rupees(data.committedPaise) })}
        </Text>
      ) : null}
      {parts.length > 0 ? (
        <Button variant="line" label={t('plan.addExpense')} onPress={() => router.push('/expense')} />
      ) : null}
    </View>
  );
}
