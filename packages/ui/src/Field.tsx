import { TextInput, View, type TextInputProps } from 'react-native';

import { fonts } from './fonts';
import { Text } from './Text';
import { useScript, useTheme } from './ThemeProvider';

type Props = TextInputProps & { label: string; prefix?: string; hint?: string; error?: string };

/** Label above, 1px border, 48 high. `prefix` shows e.g. ₹ for money. */
export function Field({ label, prefix, hint, error, style, ...rest }: Props) {
  const theme = useTheme();
  const script = useScript();
  const c = theme.colors;
  const v = theme.values;
  return (
    <View style={{ gap: v.s1 }}>
      <Text variant="label">{label}</Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: v['control-md'],
          borderWidth: v['border-width'],
          borderColor: error ? c.danger : c.border,
          paddingHorizontal: v.s3,
          gap: v.s2,
        }}>
        {prefix ? <Text color="muted">{prefix}</Text> : null}
        <TextInput
          // TalkBack reads the error with the field, so a blind user knows why Save didn't work.
          accessibilityLabel={error ? `${label}, ${error}` : label}
          // A pasted essay can't bloat the database or break layouts.
          maxLength={rest.multiline ? 2000 : 200}
          placeholderTextColor={c.muted}
          {...rest}
          style={[
            {
              flex: 1,
              color: c.foreground,
              fontFamily: script === 'devanagari' ? fonts.devanagari : fonts.body,
              fontSize: v['text-base'],
              paddingVertical: v.s2,
            },
            style,
          ]}
        />
      </View>
      {error ? (
        <Text variant="small" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" color="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
