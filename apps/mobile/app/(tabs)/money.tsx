import { nudgeMessage, upi, whatsappLink, type Paise } from '@munshi/core';
import { shiftMonth, type HelpRow, type IouRow, type Month } from '@munshi/db';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { PlanCard } from '@/components/PlanCard';
import { Screen } from '@/components/Screen';
import { useMoneyMonth } from '@/hooks/useMoneyMonth';
import { date, locale, rupees } from '@/lib/format';
import { Button, Row, Text, useTheme } from '@munshi/ui';

const thisMonth = (): Month => {
  const d = new Date();
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
};

export default function MoneyScreen() {
  const { t } = useTranslation('money');
  const { t: tc } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const [month, setMonth] = useState(thisMonth);
  const { data, settings } = useMoneyMonth(month);
  const months = t('months', { returnObjects: true }) as string[];
  const open = (id: string) => router.push(`/item/${id}`);

  const openUrl = async (url: string, app: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(t('openFailed', { app }));
    }
  };

  const remind = (row: IouRow) => {
    const message = nudgeMessage({
      locale: locale(),
      name: row.person?.name ?? t('iou.someone'),
      amount: row.outstandingPaise,
      dueOn: row.dueOn,
      myUpiId: settings.myUpiId,
      myName: settings.myName,
      currency: settings.currency,
    });
    void openUrl(whatsappLink(message, row.person?.phone), 'WhatsApp');
  };

  const payBack = (row: IouRow) => {
    if (!row.person?.upiId) return;
    void openUrl(
      upi.upiLink({ vpa: row.person.upiId, name: row.person.name, amount: row.outstandingPaise }),
      'UPI',
    );
  };

  const helpMeta = (h: HelpRow) => {
    if (h.kind === 'delivery') return t('help.delivery', { count: h.attendance.delivered ?? 0 });
    const s = h.slip!;
    const base = { came: s.came, leaves: s.leaves + s.halfDays / 2 };
    return s.advances > 0
      ? t('help.salary', { ...base, advance: rupees(s.advances) })
      : t('help.salaryNoAdvance', base);
  };

  const totals = useMemo(
    () =>
      data
        ? ([
            ['due', data.totals.duePaise, 'foreground'],
            ['paid', data.totals.paidPaise, 'muted'],
            ['owedToYou', data.totals.owedToYouPaise, 'ok'],
            ['youOwe', data.totals.youOwePaise, 'danger'],
          ] as const)
        : [],
    [data],
  );

  const empty =
    data && !data.bills.length && !data.homeHelp.length && !data.owedToYou.length && !data.youOwe.length;

  return (
    <Screen title={tc('tabs.money')}>
      <View style={styles.monthBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('previousMonth')}
          hitSlop={12}
          onPress={() => setMonth((x) => shiftMonth(x, -1))}>
          <Text variant="body">‹</Text>
        </Pressable>
        <Text variant="label" color="foreground">
          {t('monthTitle', { month: months[month.month - 1], year: month.year })}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('nextMonth')}
          hitSlop={12}
          onPress={() => setMonth((x) => shiftMonth(x, 1))}>
          <Text variant="body">›</Text>
        </Pressable>
      </View>

      <View style={[styles.totals, { borderColor: theme.colors.rule }]}>
        {totals.map(([key, amount, color]) => (
          <View
            key={key}
            style={[styles.total, { padding: theme.values.s3, borderColor: theme.colors.rule }]}>
            <Text variant="label">{t(`totals.${key}`)}</Text>
            <Text variant="body" color={amount === 0 ? 'muted' : color} style={styles.figure}>
              {rupees(amount as Paise)}
            </Text>
          </View>
        ))}
      </View>

      <PlanCard month={month} />

      {empty && <Text color="muted">{t('empty')}</Text>}

      {!!data?.bills.length && (
        <Section title={t('sections.bills')}>
          {data.bills.map((b) => (
            <Row
              key={`${b.item.id}:${b.occurrenceOn}`}
              title={b.item.title}
              meta={t(`state.${b.state}`, { date: date(b.occurrenceOn) })}
              metaColor={b.state === 'overdue' ? 'danger' : b.state === 'paid' ? 'ok' : 'muted'}
              trailing={b.amountPaise === null ? undefined : rupees(b.amountPaise)}
              trailingColor={b.state === 'paid' ? 'muted' : 'foreground'}
              onPress={() => open(b.item.id)}
            />
          ))}
        </Section>
      )}

      {!!data?.homeHelp.length && (
        <Section title={t('sections.homeHelp')}>
          {data.homeHelp.map((h) => (
            <Row
              key={h.item.id}
              title={h.person?.name ? `${h.item.title} · ${h.person.name}` : h.item.title}
              meta={h.paidPaise > 0 ? t('help.paid', { amount: rupees(h.paidPaise) }) : helpMeta(h)}
              trailing={rupees(h.duePaise)}
              trailingColor={h.duePaise === 0 ? 'muted' : 'foreground'}
              onPress={() => open(h.item.id)}
            />
          ))}
        </Section>
      )}

      {!!data?.owedToYou.length && (
        <Section title={t('sections.owedToYou')}>
          {settings.currency === 'INR' && !settings.myUpiId && (
            <Text variant="small" color="muted">
              {t('nudge.noUpi')}
            </Text>
          )}
          {data.owedToYou.map((r) => (
            <IouBlock key={r.item.id} row={r} onOpen={open}>
              <Button variant="line" label={t('actions.remind')} onPress={() => remind(r)} />
            </IouBlock>
          ))}
        </Section>
      )}

      {!!data?.youOwe.length && (
        <Section title={t('sections.youOwe')}>
          {data.youOwe.map((r) => (
            <IouBlock key={r.item.id} row={r} onOpen={open}>
              {settings.currency === 'INR' && r.person?.upiId && upi.isUpiId(r.person.upiId) ? (
                <Button variant="line" label={t('actions.pay')} onPress={() => payBack(r)} />
              ) : null}
            </IouBlock>
          ))}
        </Section>
      )}
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.values.s2 }}>
      <Text variant="label" accessibilityRole="header">
        {title}
      </Text>
      <View>{children}</View>
    </View>
  );
}

function IouBlock({
  row,
  onOpen,
  children,
}: {
  row: IouRow;
  onOpen: (id: string) => void;
  children?: React.ReactNode;
}) {
  const { t } = useTranslation('money');
  const theme = useTheme();
  const when = row.dueOn
    ? t(row.overdue ? 'iou.overdue' : 'iou.due', { date: date(row.dueOn) })
    : t('iou.noDate');
  const part =
    row.settledPaise > 0
      ? ` · ${t('iou.part', { settled: rupees(row.settledPaise), amount: rupees(row.amountPaise) })}`
      : '';
  return (
    <View style={{ gap: theme.values.s2, paddingBottom: theme.values.s3 }}>
      <Row
        title={row.person?.name ?? row.item.title}
        meta={when + part}
        metaColor={row.overdue ? 'danger' : 'muted'}
        trailing={rupees(row.outstandingPaise)}
        onPress={() => onOpen(row.item.id)}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  monthBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  totals: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderLeftWidth: 1 },
  total: { width: '50%', borderRightWidth: 1, borderBottomWidth: 1, gap: 4 },
  figure: { fontVariant: ['tabular-nums'] },
});
