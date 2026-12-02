import { Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { fonts } from './fonts';
import { useScript, useTheme } from './ThemeProvider';
import type { ColorToken } from './tokens';

export type TextVariant = 'body' | 'small' | 'label' | 'display' | 'amount';

type Props = TextProps & { variant?: TextVariant; color?: ColorToken };

export function Text({ variant = 'body', color, style, ...rest }: Props) {
  const theme = useTheme();
  const script = useScript();
  const v = theme.values;
  const devanagari = script === 'devanagari';

  const roles: Record<TextVariant, TextStyle> = {
    body: { fontFamily: devanagari ? fonts.devanagari : fonts.body, fontSize: v['text-base'] },
    small: { fontFamily: devanagari ? fonts.devanagari : fonts.body, fontSize: v['text-sm'] },
    label: {
      fontFamily: devanagari ? fonts.devanagariMedium : fonts.bodyMedium,
      fontSize: v['text-xs'],
      letterSpacing: devanagari ? 0 : v['text-xs'] * 0.1,
      textTransform: devanagari ? 'none' : 'uppercase',
    },
    display: {
      fontFamily: devanagari ? fonts.devanagariBold : fonts.display,
      fontSize: 32,
      letterSpacing: devanagari ? 0 : -0.64,
      textTransform: devanagari ? 'none' : 'uppercase',
    },
    amount: { fontFamily: fonts.display, fontSize: 40, fontVariant: ['tabular-nums'] },
  };

  const defaultColor: ColorToken = variant === 'label' ? 'muted' : 'foreground';
  // Devanagari sits taller than DM Mono; extra line height stops matras clipping.
  const lineHeight = (roles[variant].fontSize ?? v['text-base']) * (devanagari ? 1.7 : v['leading-normal']);

  return (
    <RNText
      {...rest}
      style={[roles[variant], { color: theme.colors[color ?? defaultColor], lineHeight }, style]}
    />
  );
}
