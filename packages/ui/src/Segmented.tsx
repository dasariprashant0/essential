import { Pressable, View } from 'react-native';

import { Text } from './Text';
import { useTheme } from './ThemeProvider';

type Props<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
};

export function Segmented<T extends string>({ options, value, onChange, label }: Props<T>) {
  const theme = useTheme();
  const c = theme.colors;
  const v = theme.values;
  return (
    <View style={{ gap: v.s1 }}>
      {label ? <Text variant="label">{label}</Text> : null}
      <View
        accessibilityRole="radiogroup"
        style={{ flexDirection: 'row', borderWidth: v['border-width'], borderColor: c.foreground }}>
        {options.map((o, i) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => onChange(o.value)}
              style={{
                flex: 1,
                minHeight: v['control-md'],
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: on ? c.foreground : 'transparent',
                borderLeftWidth: i === 0 ? 0 : v['border-width'],
                borderLeftColor: c.foreground,
              }}>
              <Text variant="small" color={on ? 'background' : 'foreground'}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
