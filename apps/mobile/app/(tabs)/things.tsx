import { diffDays, fillPlaceholders, instantToLocal } from '@munshi/core';
import { getTemplate } from '@munshi/templates';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/Screen';
import { useItems } from '@/db/hooks';
import { date, deviceTimeZone, locale, relative } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { Button, Field, Row, Text } from '@munshi/ui';

export default function ThingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const items = useItems();
  const [query, setQuery] = useState('');
  const now = useNow();
  const today = instantToLocal(now, deviceTimeZone()).date;
  const lang = locale();

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => {
      const template = getTemplate(i.templateId);
      return [i.title, template?.name.en, template?.name.hi].some((s) => s?.toLowerCase().includes(q));
    });
  }, [items, query]);

  return (
    <Screen
      eyebrow={t('things.count', { count: items.length })}
      title={t('tabs.things')}
      action={<Button variant="solid" label={t('common.add')} onPress={() => router.push('/add')} />}>
      {items.length > 0 ? (
        <Field label={t('common.search')} value={query} onChangeText={setQuery} returnKeyType="search" />
      ) : null}
      <View>
        {shown.map((item) => {
          const template = getTemplate(item.templateId);
          const summary = template?.summary
            ? fillPlaceholders(template.summary[lang], item.fields, lang)
            : '';
          return (
            <Row
              key={item.id}
              title={item.title}
              meta={[item.nextDueOn ? date(item.nextDueOn) : t('things.noneDue'), summary]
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
