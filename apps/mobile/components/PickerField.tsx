import { isLocalDate, isLocalTime, minutesToTime, timeToMinutes, ymd } from '@munshi/core';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, View } from 'react-native';

import { date as formatDate } from '@/lib/format';
import { Text, useTheme } from '@munshi/ui';

type Props = {
  label: string;
  mode: 'date' | 'time';
  value: string;
  placeholder: string;
  error?: string;
  onChange: (value: string) => void;
  /** Shown for optional fields with a value, so a date picked by mistake can be taken back. */
  clearLabel?: string;
};

const pad = (n: number) => String(n).padStart(2, '0');

/** A date (YYYY-MM-DD) or time (HH:mm) field that opens the Android picker dialog. */
export function PickerField({ label, mode, value, placeholder, error, onChange, clearLabel }: Props) {
  const theme = useTheme();
  const c = theme.colors;
  const v = theme.values;

  const open = () => {
    const now = new Date();
    let initial = now;
    if (mode === 'date' && isLocalDate(value)) {
      const { year, month, day } = ymd(value);
      initial = new Date(year, month - 1, day);
    } else if (mode === 'time' && isLocalTime(value)) {
      const m = timeToMinutes(value);
      initial = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(m / 60), m % 60);
    }
    DateTimePickerAndroid.open({
      value: initial,
      mode,
      is24Hour: true,
      onChange: (event, picked) => {
        if (event.type !== 'set' || !picked) return;
        onChange(
          mode === 'date'
            ? `${picked.getFullYear()}-${pad(picked.getMonth() + 1)}-${pad(picked.getDate())}`
            : minutesToTime(picked.getHours() * 60 + picked.getMinutes()),
        );
      },
    });
  };

  const shown = value ? (mode === 'date' && isLocalDate(value) ? formatDate(value) : value) : '';

  return (
    <View style={{ gap: v.s1 }}>
      <Text variant="label">{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[label, shown || placeholder, error].filter(Boolean).join(', ')}
        onPress={open}
        style={{
          minHeight: v['control-md'],
          justifyContent: 'center',
          borderWidth: v['border-width'],
          borderColor: error ? c.danger : c.border,
          paddingHorizontal: v.s3,
        }}>
        <Text color={shown ? 'foreground' : 'muted'}>{shown || placeholder}</Text>
      </Pressable>
      {clearLabel && value ? (
        <Pressable accessibilityRole="button" onPress={() => onChange('')} hitSlop={8}>
          <Text variant="small" color="muted">
            {clearLabel}
          </Text>
        </Pressable>
      ) : null}
      {error ? (
        <Text variant="small" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
