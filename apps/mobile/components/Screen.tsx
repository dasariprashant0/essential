import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, useTheme } from '@munshi/ui';

type Props = {
  title: string;
  /** Small line above the title, e.g. the date or the pack. */
  eyebrow?: string;
  /** Header action on the right, e.g. an Add button. */
  action?: ReactNode;
  /** Shows a Back link above the title. */
  onBack?: () => void;
  /** Pinned below the scroll area, e.g. a Save button. */
  footer?: ReactNode;
  children?: ReactNode;
};

export function Screen({ title, eyebrow, action, onBack, footer, children }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const pad = theme.values.s5;

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.fill, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: pad, gap: theme.values.s4 }}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            onPress={onBack}
            hitSlop={12}
            style={{ alignSelf: 'flex-start', paddingVertical: theme.values.s1 }}>
            <Text color="muted">{t('common.back')}</Text>
          </Pressable>
        ) : null}
        <View style={styles.header}>
          <View style={styles.fill}>
            {eyebrow ? <Text variant="label">{eyebrow}</Text> : null}
            <Text variant="display" accessibilityRole="header">
              {title}
            </Text>
          </View>
          {action}
        </View>
        {children}
      </ScrollView>
      {footer ? (
        <View
          style={{
            padding: pad,
            borderTopWidth: theme.values['border-width'],
            borderTopColor: theme.colors.rule,
          }}>
          {footer}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
});
