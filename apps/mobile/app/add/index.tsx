import type { Template } from '@munshi/core';
import { packs, templates } from '@munshi/templates';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/Screen';
import { locale } from '@/lib/format';
import { Field, Row, Text, useTheme } from '@munshi/ui';

// A whole phrase rarely matches; any word of three letters or more that a name or keyword contains does.
const matches = (t: Template, q: string) => {
  const hay = [t.name.en, t.name.hi, ...t.keywords.en, ...t.keywords.hi].map((s) => s.toLowerCase());
  if (hay.some((s) => s.includes(q))) return true;
  const words = q.split(/\s+/).filter((w) => w.length >= 3);
  return words.some((w) => hay.some((s) => s.includes(w) || (s.length >= 3 && w.includes(s))));
};

export default function AddPicker() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { q: initial } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(initial ?? '');
  const lang = locale();

  const q = query.trim().toLowerCase();
  const found = useMemo(() => (q ? templates.filter((tpl) => matches(tpl, q)) : []), [q]);

  const row = (tpl: Template) => (
    <Row key={tpl.id} title={tpl.name[lang]} onPress={() => router.replace(`/add/${tpl.id}`)} />
  );

  return (
    <Screen title={t('add.title')} onBack={() => router.back()}>
      <Field
        label={t('add.search')}
        placeholder={t('add.searchHint')}
        value={query}
        onChangeText={setQuery}
        autoFocus
      />
      <Row
        title={t('add.quick')}
        onPress={() =>
          router.replace({ pathname: '/add/quick', params: query.trim() ? { text: query } : {} })
        }
      />
      {q ? (
        <View>
          {found.map(row)}
          {found.length === 0 ? <Text color="muted">{t('add.noMatch')}</Text> : null}
        </View>
      ) : (
        packs.map((pack) => {
          const list = templates.filter((tpl) => tpl.pack === pack.id);
          if (list.length === 0) return null;
          return (
            <View key={pack.id} style={{ gap: theme.values.s1 }}>
              <Text variant="label">{pack.name[lang]}</Text>
              {list.map(row)}
            </View>
          );
        })
      )}
    </Screen>
  );
}
