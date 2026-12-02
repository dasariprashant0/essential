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
import { alerts, deleteItem, updateItem, type Item } from '@munshi/db';
import { getTemplate } from '@munshi/templates';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { and, asc, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { useDb } from '@/db';
import { useAnswered, useItem, useItemLog } from '@/db/hooks';
import { logEntryFor, quickActions } from '@/lib/actions';
import { date, locale, relative, rupees } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { answer, replan } from '@/services/planner';
import { Button, Row, Text, useTheme } from '@munshi/ui';

/** The earliest occurrence nobody has answered: an overdue one first, else the next one ahead. */
function openOccurrence(item: Item, answered: Set<string>, today: string): Occurrence | undefined {
  const open = (o: Occurrence) => !answered.has(`${item.id}:${o.on}`);
  const back = item.schedule.kind === 'daily_service' ? today : addDays(today, -60);
  const recent = occurrences(item.schedule, back, today).find(open);
  if (recent) return recent;
  return occurrences(item.schedule, addDays(today, 1), addDays(today, 3660)).find(open);
}

const pad = (n: number) => String(n).padStart(2, '0');

export default function ItemDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { db, ctx } = useDb();
  const item = useItem(id);
  const log = useItemLog(id);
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
  const occ = openOccurrence(item, answered, today);
  const days = occ ? diffDays(occ.on, today) : undefined;
  const actions = occ ? quickActions(template, item) : [];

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

  const remove = () =>
    Alert.alert(t('item.deleteTitle'), t('item.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          deleteItem(db, ctx, item.id);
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
      </View>

      {occ && (actions.length > 0 || template?.action === 'renew') ? (
        <View style={{ gap: theme.values.s2 }}>
          {template?.action === 'renew' ? (
            <Button variant="solid" label={t('item.renewed')} onPress={renew} />
          ) : (
            actions.map((a, i) => (
              <Button
                key={a.kind}
                variant={i === 0 ? 'solid' : 'line'}
                label={t(`log.${a.kind}`)}
                onPress={() => answer(db, ctx, logEntryFor(item, occ.on, a.kind))}
              />
            ))
          )}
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
          />
        ))}
      </View>

      <Button variant="danger" label={t('common.delete')} onPress={remove} />
    </Screen>
  );
}
