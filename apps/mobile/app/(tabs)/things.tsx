import { diffDays, fillPlaceholders, instantToLocal } from '@munshi/core';
import { getTemplate, packs } from '@munshi/templates';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { MonthView } from '@/components/MonthView';
import { Screen } from '@/components/Screen';
import { useItems } from '@/db/hooks';
import { date, deviceTimeZone, locale, relative } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { Button, Chip, ChipGroup, Field, Row, Segmented, Text } from '@munshi/ui';

export default function ThingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const items = useItems();
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'list' | 'month'>('list');
  const [pack, setPack] = useState<string | null>(null);
  // Only packs the user has something in, so the chips stay short.
  const usedPacks = useMemo(() => {
    const used = new Set(items.map((i) => getTemplate(i.templateId)?.pack));
    return packs.filter((p) => used.has(p.id));
  }, [items]);
  const now = useNow();
  const today = instantToLocal(now, deviceTimeZone()).date;
  const lang = locale();

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const inPack = pack ? items.filter((i) => getTemplate(i.templateId)?.pack === pack) : items;
    if (!q) return inPack;
    return inPack.filter((i) => {
      const template = getTemplate(i.templateId);
      return [i.title, template?.name.en, template?.name.hi].some((s) => s?.toLowerCase().includes(q));
    });
  }, [items, query, pack]);

  return (
    <Screen
      eyebrow={t('things.count', { count: items.length })}
      title={t('tabs.things')}
      action={<Button variant="solid" label={t('common.add')} onPress={() => router.push('/add')} />}>
      {items.length > 0 ? (
        <Segmented
          label={t('things.view')}
          options={[
            { value: 'list', label: t('things.list') },
            { value: 'month', label: t('things.month') },
          ]}
          value={view}
          onChange={setView}
        />
      ) : null}
      {view === 'month' && items.length > 0 ? <MonthView items={items} today={today} /> : null}
      {view === 'list' && items.length > 0 ? (
        <Field label={t('common.search')} value={query} onChangeText={setQuery} returnKeyType="search" />
      ) : null}
      {view === 'list' && usedPacks.length > 1 ? (
        <ChipGroup scroll>
          <Chip label={t('things.all')} selected={pack === null} onPress={() => setPack(null)} />
          {usedPacks.map((p) => (
            <Chip
              key={p.id}
              label={p.name[lang]}
              selected={pack === p.id}
              onPress={() => setPack(pack === p.id ? null : p.id)}
            />
          ))}
        </ChipGroup>
      ) : null}
      <View style={view === 'month' ? { display: 'none' } : undefined}>
        {shown.map((item) => {
          const template = getTemplate(item.templateId);
          const summary = template?.summary
            ? fillPlaceholders(template.summary[lang], item.fields, lang, template.fields)
            : '';
          return (
            <Row
              key={item.id}
              title={item.title}
              meta={[
                item.status === 'paused' ? t('item.paused') : null,
                item.nextDueOn ? date(item.nextDueOn) : t('things.noneDue'),
                summary,
              ]
                .filter(Boolean)
                .join(' · ')}
              trailing={item.nextDueOn ? relative(diffDays(item.nextDueOn, today)) : undefined}
              trailingColor="muted"
              onPress={() => router.push(`/item/${item.id}`)}
            />
          );
        })}
      </View>
      {items.length === 0 ? <Text color="muted">{t('things.empty')}</Text> : null}
    </Screen>
  );
}
