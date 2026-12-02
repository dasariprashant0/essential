import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from './Text';
import { useTheme } from './ThemeProvider';

type Props = { label: string; selected?: boolean; onPress?: () => void };

/** Multi-select chip; selected = ink fill. */
export function Chip({ label, selected = false, onPress }: Props) {
  const theme = useTheme();
  const c = theme.colors;
  const v = theme.values;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={{
        minHeight: v['control-sm'],
        paddingHorizontal: v.s3,
        justifyContent: 'center',
        borderWidth: v['border-width'],
        borderColor: c.foreground,
        backgroundColor: selected ? c.foreground : 'transparent',
      }}>
      <Text variant="small" color={selected ? 'background' : 'foreground'}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ChipGroup({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.values.s2 }}>{children}</View>;
}
