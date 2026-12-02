import { Pressable, type PressableProps } from 'react-native';

import { Text } from './Text';
import { useTheme } from './ThemeProvider';

export type ButtonVariant = 'solid' | 'line' | 'ghost' | 'danger';

type Props = Omit<PressableProps, 'children'> & { label: string; variant?: ButtonVariant };

/** One `solid` per screen (docs/design/design-system.md). */
export function Button({ label, variant = 'line', disabled, style, ...rest }: Props) {
  const theme = useTheme();
  const c = theme.colors;
  const v = theme.values;
  const solid = variant === 'solid';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      {...rest}
      style={(state) => [
        {
          minHeight: solid ? v['control-lg'] : v['control-md'],
          paddingHorizontal: v.s4,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: variant === 'ghost' ? 0 : v['border-width'],
          borderColor: variant === 'danger' ? c.danger : solid ? c.accent : c.foreground,
          backgroundColor: solid ? c.accent : state.pressed ? c.wash : 'transparent',
          opacity: disabled ? v['opacity-disabled'] : state.pressed && solid ? 0.85 : 1,
        },
        typeof style === 'function' ? style(state) : style,
      ]}>
      <Text variant="body" color={solid ? 'on-accent' : variant === 'danger' ? 'danger' : 'foreground'}>
        {label}
      </Text>
    </Pressable>
  );
}
