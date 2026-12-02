import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, useTheme } from '@munshi/ui';

type Props = { title: string; children?: ReactNode };

export function Screen({ title, children }: Props) {
  const theme = useTheme();
  const pad = theme.values.s5;

  return (
    <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={{ padding: pad, gap: theme.values.s4 }}>
        <Text variant="display" accessibilityRole="header">
          {title}
        </Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
