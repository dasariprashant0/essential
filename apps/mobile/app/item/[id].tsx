import {
  addDays,
  diffDays,
  instantToLocal,
  isLocalDate,
  occurrences,
  type Occurrence,
  type Paise,
  type Schedule,
} from '@munshi/core';
import {
  alerts,
  DELIVERY_TEMPLATES,
  deleteItem,
  getSettings,
  iouBalance,
  isIou,
  setItemStatus,
  undoLogEntry,
  updateItem,
  type Item,
  type LogEntry,
} from '@munshi/db';
import { getTemplate } from '@munshi/templates';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { and, asc, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, Share, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { useDb } from '@/db';
import { useAnswered, useItem, useItemLog, usePerson } from '@/db/hooks';
import { logEntryFor, quickActions } from '@/lib/actions';
import { remindOnWhatsApp } from '@/lib/contact';
import { date, locale, relative, rupees } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { answer, dismiss, replan } from '@/services/planner';
import { Button, Row, Text, useTheme } from '@munshi/ui';

/** The earliest occurrence nobody has answered: an overdue one first, else the next one ahead. */
// Birthdays and festivals have nothing to answer, so a past one is history, not overdue. A loan's
// promised date stays open however long ago it was.
function openOccurrence(
  item: Item,
  answered: Set<string>,
  today: string,
  history: boolean,
): Occurrence | undefined {
  const open = (o: Occurrence) => !answered.has(`${item.id}:${o.on}`);
  const back =
    item.schedule.kind === 'daily_service' || history
      ? today
      : item.schedule.kind === 'once'
        ? addDays(today, -3660)
        : addDays(today, -60);
  const recent = occurrences(item.schedule, back, today).find(open);
  if (recent) return recent;
  return occurrences(item.schedule, addDays(today, 1), addDays(today, 3660)).find(open);
}

const pad = (n: number) => String(n).padStart(2, '0');

export default function ItemDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { t: tm } = useTranslation('money');
  const router = useRouter();
  const theme = useTheme();
  const { db, ctx } = useDb();
  const item = useItem(id);
  const log = useItemLog(id);
  const person = usePerson(item?.personId ?? null);
  const answered = useAnswered();
  const { data: nextAlert } = useLiveQuery(
    db
      .select()
      .from(alerts)
      .where(and(eq(alerts.itemId, id), eq(alerts.state, 'booked')))
      .orderBy(asc(alerts.fireAt))
      .limit(1),
    [id],
  );
  const lang = locale();
  const now = useNow();

  if (!item || item.deletedAt) {
    return (
      <Screen title={t('item.gone')} onBack={() => router.back()}>
        <Text color="muted">{t('item.goneHint')}</Text>
      </Screen>
    );
  }

  const template = getTemplate(item.templateId);
  const tz = item.schedule.tz;
  const today = instantToLocal(now, tz).date;
  const occ = openOccurrence(item, answered, today, template?.action === 'none');
  const days = occ ? diffDays(occ.on, today) : undefined;
  const actions = occ ? quickActions(template, item) : [];
  const paused = item.status === 'paused';
  const iou = isIou(item) ? iouBalance(item, log) : undefined;
  const iouOpen = iou !== undefined && iou.outstandingPaise > 0;

  const renew = () => {
    if (item.schedule.kind !== 'expiry') return;
    const s = item.schedule;
    const base = new Date();
    base.setFullYear(base.getFullYear() + 1);
    DateTimePickerAndroid.open({
      value: base,
      mode: 'date',
      minimumDate: new Date(),
      onChange: async (event, picked) => {
        if (event.type !== 'set' || !picked) return;
        const on = `${picked.getFullYear()}-${pad(picked.getMonth() + 1)}-${pad(picked.getDate())}`;
        const key = template?.fields.find((f) => f.role === 'primaryDate')?.key;
        const schedule: Schedule = { ...s, expiresOn: on };
        await answer(db, ctx, logEntryFor(item, s.expiresOn, 'renewed'));
        updateItem(db, ctx, item.id, { schedule, fields: key ? { ...item.fields, [key]: on } : item.fields });
        await replan(db);
      },
    });
  };

  const undo = (e: LogEntry) =>
    Alert.alert(t('item.undoTitle'), t('item.undoBody', { what: t(`log.${e.kind}`) }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('item.undo'),
        style: 'destructive',
        onPress: async () => {
          undoLogEntry(db, ctx, e.id);
          // Undoing the latest renewal puts the old expiry date back.
          const latestRenewal = log.find((l) => l.kind === 'renewed');
          if (
            e.kind === 'renewed' &&
            e.id === latestRenewal?.id &&
            e.occurrenceOn &&
            item.schedule.kind === 'expiry'
          ) {
            const key = template?.fields.find((f) => f.role === 'primaryDate')?.key;
            updateItem(db, ctx, item.id, {
              schedule: { ...item.schedule, expiresOn: e.occurrenceOn },
              fields: key ? { ...item.fields, [key]: e.occurrenceOn } : item.fields,
            });
          }
          await replan(db);
        },
      },
    ]);

  const togglePause = async () => {
    setItemStatus(db, ctx, item.id, paused ? 'active' : 'paused');
    await replan(db);
  };

  const share = () => {
    const lines = [
      item.title,
      occ ? [date(occ.on), occ.at].filter(Boolean).join(' · ') : null,
      item.amountPaise != null ? rupees(item.amountPaise) : null,
      ...(template?.fields ?? []).map((f) => {
        const v = fieldValue(f.key, f.type);
        return v && f.type !== 'person' ? `${f.label[lang]}: ${v}` : null;
      }),
      item.notes,
    ].filter(Boolean);
    void Share.share({ message: lines.join('\n') });
  };

  // Home help: a day missed in the app, salary paid, an advance given.
  const dailyHelp = item.schedule.kind === 'daily_service';
  const markDay = () =>
    DateTimePickerAndroid.open({
      value: new Date(now - 86_400_000),
      mode: 'date',
      maximumDate: new Date(now),
      onChange: (event, picked) => {
        if (event.type !== 'set' || !picked) return;
        const on = `${picked.getFullYear()}-${pad(picked.getMonth() + 1)}-${pad(picked.getDate())}`;
        const kinds = quickActions(template, item).map((a) => a.kind);
        Alert.alert(
          date(on),
          undefined,
          [
            ...kinds.map((kind) => ({
              text: t(`log.${kind}`),
              onPress: () => void answer(db, ctx, logEntryFor(item, on, kind)),
            })),
            { text: t('common.cancel'), style: 'cancel' as const },
          ],
          { cancelable: true },
        );
      },
    });

  const amountScreen = (params: Record<string, string>) =>
    router.push({ pathname: '/log-amount', params: { itemId: item.id, ...params } });

  // Salary for last month is usually paid in the first days of this one; count it where it belongs.
  const paySalary = () => {
    const lastMonthEnd = addDays(`${today.slice(0, 8)}01`, -1);
    Alert.alert(t('item.paidSalary'), t('item.salaryFor'), [
      { text: t('item.thisMonth'), onPress: () => amountScreen({ kind: 'paid' }) },
      { text: t('item.lastMonth'), onPress: () => amountScreen({ kind: 'paid', forDay: lastMonthEnd }) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const remove = () =>
    Alert.alert(t('item.deleteTitle'), t('item.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          deleteItem(db, ctx, item.id);
          await dismiss(item.id);
          await replan(db);
          router.back();
        },
      },
    ]);

  const fieldValue = (key: string, type: string): string | undefined => {
    const v = item.fields[key];
    if (v === undefined || v === null || v === '') return undefined;
    if (type === 'date' && typeof v === 'string' && isLocalDate(v)) return date(v);
    if (type === 'money' && typeof v === 'number') return rupees(v as Paise);
    if (type === 'select')
      return (
        template?.fields.find((f) => f.key === key)?.options?.find((o) => o.value === v)?.label[lang] ??
        String(v)
      );
    return Array.isArray(v) ? v.join(', ') : String(v);
  };

  const alert = nextAlert[0];
  const alertLocal = alert ? instantToLocal(Date.parse(alert.fireAt), tz) : undefined;

  return (
    <Screen
      eyebrow={template?.name[lang]}
      title={item.title}
      onBack={() => router.back()}
      action={
        <Button
          variant="ghost"
          label={t('common.edit')}
          onPress={() =>
            router.push({
              pathname: '/add/[templateId]',
              params: { templateId: item.templateId, itemId: item.id },
            })
          }
        />
      }>
      <View style={{ gap: theme.values.s1 }}>
        {occ && days !== undefined ? (
          <>
            <Text variant="amount" color={days < 0 ? 'danger' : 'foreground'}>
              {relative(days)}
            </Text>
            <Text color="muted">{[date(occ.on), occ.at].filter(Boolean).join(' · ')}</Text>
          </>
        ) : (
          <Text color="muted">{t('things.noneDue')}</Text>
        )}
        {item.amountPaise != null ? <Text>{rupees(item.amountPaise)}</Text> : null}
        {iou && iou.settledPaise > 0 ? (
          <Text color="muted">
            {t('item.settled', { settled: rupees(iou.settledPaise), left: rupees(iou.outstandingPaise) })}
          </Text>
        ) : null}
        {paused ? <Text color="danger">{t('item.pausedHint')}</Text> : null}
      </View>

      {!paused && occ && (actions.length > 0 || template?.action === 'renew') ? (
        <View style={{ gap: theme.values.s2 }}>
          {template?.action === 'renew' ? (
            <Button variant="solid" label={t('item.renewed')} onPress={renew} />
          ) : (
            actions.map((a, i) => (
              <Button
                key={a.kind}
                variant={i === 0 ? 'solid' : 'line'}
                label={t(`log.${a.kind}`)}
                onPress={() =>
                  iouOpen && (a.kind === 'paid' || a.kind === 'received')
                    ? answer(db, ctx, {
                        ...logEntryFor(item, occ.on, a.kind),
                        amountPaise: iou.outstandingPaise,
                      })
                    : !iou && item.amountPaise == null && (a.kind === 'paid' || a.kind === 'received')
                      ? // No usual amount to record: ask how much instead of logging nothing.
                        amountScreen({ kind: a.kind, on: occ.on, blank: '1' })
                      : answer(db, ctx, logEntryFor(item, occ.on, a.kind))
                }
              />
            ))
          )}
          {template?.action === 'paid' && !iou ? (
            <>
              <Button
                variant="ghost"
                label={t('item.paidOther')}
                onPress={() => amountScreen({ kind: 'paid', on: occ.on })}
              />
              <Button
                variant="ghost"
                label={t('item.paidSome')}
                onPress={() => amountScreen({ kind: 'paid', blank: '1' })}
              />
            </>
          ) : null}
          {iouOpen ? (
            <Button
              variant="ghost"
              label={t(item.moneyDirection === 'receive' ? 'item.gotPart' : 'item.paidPart')}
              onPress={() =>
                amountScreen({
                  kind: item.moneyDirection === 'receive' ? 'received' : 'paid',
                  on: occ.on,
                  outstanding: String(iou.outstandingPaise),
                })
              }
            />
          ) : null}
          {iouOpen && item.moneyDirection === 'receive' ? (
            <Button
              variant="line"
              label={tm('actions.remind')}
              onPress={() => remindOnWhatsApp(person, iou.outstandingPaise, item.nextDueOn, getSettings(db))}
            />
          ) : null}
        </View>
      ) : null}

      <View>
        <Text variant="label">{t('item.nextAlert')}</Text>
        <Row
          title={alert && alertLocal ? `${date(alertLocal.date)} · ${alertLocal.time}` : t('item.noAlert')}
          meta={alert ? t(`level.${alert.level}`) : undefined}
        />
      </View>

      {template ? (
        <View>
          <Text variant="label">{t('item.details')}</Text>
          {template.fields.map((f) => {
            const v = fieldValue(f.key, f.type);
            return v ? <Row key={f.key} title={v} meta={f.label[lang]} /> : null;
          })}
        </View>
      ) : null}

      {dailyHelp && !paused ? (
        <View style={{ gap: theme.values.s2 }}>
          <Button variant="line" label={t('item.markDay')} onPress={markDay} />
          {item.moneyDirection === 'pay' ? (
            <>
              <Button variant="line" label={t('item.paidSalary')} onPress={paySalary} />
              {DELIVERY_TEMPLATES.has(item.templateId) ? null : (
                <Button
                  variant="line"
                  label={t('item.gaveAdvance')}
                  onPress={() => amountScreen({ kind: 'advance', blank: '1' })}
                />
              )}
            </>
          ) : null}
        </View>
      ) : null}

      {item.notes ? (
        <View style={{ gap: theme.values.s1 }}>
          <Text variant="label">{t('item.notes')}</Text>
          <Text>{item.notes}</Text>
        </View>
      ) : null}

      <View>
        <Text variant="label">{t('item.history')}</Text>
        {log.length === 0 ? <Text color="muted">{t('item.noHistory')}</Text> : null}
        {log.slice(0, 30).map((e) => (
          <Row
            key={e.id}
            title={t(`log.${e.kind}`)}
            meta={
              e.occurrenceOn ? date(e.occurrenceOn) : date(instantToLocal(Date.parse(e.occurredAt), tz).date)
            }
            trailing={e.amountPaise != null ? rupees(e.amountPaise) : undefined}
            onPress={() => undo(e)}
          />
        ))}
        {log.length > 0 ? (
          <Text variant="small" color="muted">
            {t('item.undoHint')}
          </Text>
        ) : null}
      </View>

      <View style={{ gap: theme.values.s2 }}>
        <Button variant="line" label={t('item.share')} onPress={share} />
        <Button variant="line" label={t(paused ? 'item.resume' : 'item.pause')} onPress={togglePause} />
        <Button variant="danger" label={t('common.delete')} onPress={remove} />
      </View>
    </Screen>
  );
}
