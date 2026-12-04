import { monthDays, shiftMonth, ymd, type LocalDate } from '@munshi/core';
import type { Item } from '@munshi/db';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { date, locale } from '@/lib/format';
import { Button, Row, Text, useTheme } from '@munshi/ui';

const WEEK_START = new Date(Date.UTC(2024, 0, 1)); // a Monday

/** Month grid with a mark on days that have something due, and the selected day's list below. */
export function MonthView({ items, today }: { items: Item[]; today: LocalDate }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const now = ymd(today);
  const [shown, setShown] = useState({ year: now.year, month: now.month });
  const [selected, setSelected] = useState<LocalDate>(today);
  const lang = locale();
  const tag = lang === 'hi' ? 'hi-IN' : 'en-IN';

  const { leading, days } = useMemo(() => monthDays(items, shown.year, shown.month), [items, shown]);
  const title = new Date(Date.UTC(shown.year, shown.month - 1, 1)).toLocaleDateString(tag, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(WEEK_START.getTime() + i * 86_400_000).toLocaleDateString(tag, {
      weekday: 'narrow',
      timeZone: 'UTC',
    }),
  );
  const cells: (LocalDate | null)[] = [...Array<null>(leading).fill(null), ...days.map((d) => d.on)];
  while (cells.length % 7) cells.push(null);
  const day = days.find((d) => d.on === selected);
  const move = (by: number) => {
    const next = shiftMonth(shown.year, shown.month, by);
    setShown(next);
    setSelected(
      next.year === now.year && next.month === now.month
        ? today
        : `${next.year}-${String(next.month).padStart(2, '0')}-01`,
    );
  };

  return (
    <View style={{ gap: theme.values.s3 }}>
      <View style={styles.header}>
        <Button
          variant="ghost"
          label="‹"
          accessibilityLabel={t('things.prevMonth')}
          onPress={() => move(-1)}
        />
        <Text variant="label" accessibilityRole="header">
          {title}
        </Text>
        <Button
          variant="ghost"
          label="›"
          accessibilityLabel={t('things.nextMonth')}
          onPress={() => move(1)}
        />
      </View>
      <View style={styles.grid}>
        {weekdays.map((w, i) => (
          <View key={`w${i}`} style={styles.cell}>
            <Text variant="small" color="muted">
              {w}
            </Text>
          </View>
        ))}
        {cells.map((on, i) => {
          if (!on) return <View key={`b${i}`} style={styles.cell} />;
          const entries = days[Number(on.slice(8, 10)) - 1]!.entries;
          const rings = entries.some((e) => e.item.alertRules.some((r) => r.level === 'ring'));
          const isSelected = on === selected;
          return (
            <Pressable
              key={on}
              accessibilityRole="button"
              accessibilityLabel={`${date(on)}, ${t('things.dueCount', { count: entries.length })}`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => setSelected(on)}
              style={[
                styles.cell,
                isSelected && { backgroundColor: theme.colors.wash },
                on === today && {
                  borderWidth: theme.values['border-width'],
                  borderColor: theme.colors.accent,
                },
              ]}>
              <Text variant="small" color={entries.length ? 'foreground' : 'muted'}>
                {String(Number(on.slice(8, 10)))}
              </Text>
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: entries.length
                      ? rings
                        ? theme.colors.danger
                        : theme.colors.accent
                      : 'transparent',
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
      <View>
        <Text variant="label">{date(selected)}</Text>
        {day && day.entries.length > 0 ? (
          day.entries.map(({ item, occurrence }) => (
            <Row
              key={`${item.id}:${occurrence.on}`}
              title={item.title}
              meta={occurrence.at ?? undefined}
              onPress={() => router.push(`/item/${item.id}`)}
            />
          ))
        ) : (
          <Text variant="small" color="muted">
            {t('things.nothingThisDay')}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
