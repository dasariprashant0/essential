import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from './Text';
import { useTheme } from './ThemeProvider';
import type { ColorToken } from './tokens';

type Props = {
  title: string;
  meta?: string;
  metaColor?: ColorToken;
  trailing?: string;
  trailingColor?: ColorToken;
  right?: ReactNode;
  onPress?: () => void;
  accessibilityHint?: string;
};

/** Divider-separated list row: title, meta, trailing value. */
export function Row({
  title,
  meta,
  metaColor = 'muted',
  trailing,
  trailingColor = 'foreground',
  right,
  onPress,
  accessibilityHint,
}: Props) {
  const theme = useTheme();
  const v = theme.values;
  const body = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: v.s3,
        minHeight: v['control-md'],
        paddingVertical: v.s3,
        borderBottomWidth: v['border-width'],
        borderBottomColor: theme.colors.rule,
      }}>
      <View style={{ flex: 1, gap: v.s1 }}>
        <Text>{title}</Text>
        {meta ? (
          <Text variant="small" color={metaColor}>
            {meta}
          </Text>
        ) : null}
      </View>
      {trailing ? <Text color={trailingColor}>{trailing}</Text> : null}
      {right}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      {body}
    </Pressable>
  );
}
