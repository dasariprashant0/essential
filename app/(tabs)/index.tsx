import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useEffect, useState } from 'react';
import { Alert, FlatList, Platform, Pressable, StyleSheet, Switch, TextInput } from 'react-native';

import { Text, View, useThemeColor } from '@/components/Themed';
import { Alarm, addAlarm, deleteAlarm, loadAlarms, setupAlarmPermissions, toggleAlarm } from '@/lib/alarms';

function defaultTime(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(7, 0, 0, 0);
  return d;
}

const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { weekday: 'short', dateStyle: 'medium', timeStyle: 'short' });

const isPast = (iso: string) => new Date(iso).getTime() <= Date.now();

export default function AlarmsScreen() {
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [label, setLabel] = useState('');
  const [when, setWhen] = useState(defaultTime);
  const text = useThemeColor({}, 'text');
  const tint = useThemeColor({}, 'tint');

  useEffect(() => {
    loadAlarms().then(setAlarms);
    setupAlarmPermissions().then((ok) => {
      if (!ok) Alert.alert('Notifications are off', 'Alarms cannot ring until you allow notifications in Settings.');
    });
  }, []);

  const run = async (fn: () => Promise<Alarm[]>) => {
    try {
      setAlarms(await fn());
    } catch (e) {
      Alert.alert('Could not update alarm', e instanceof Error ? e.message : String(e));
    }
  };

  const pickAndroid = (mode: 'date' | 'time') =>
    DateTimePickerAndroid.open({
      value: when,
      mode,
      minimumDate: mode === 'date' ? new Date() : undefined,
      onChange: (_, date) => date && setWhen(date),
    });

  const save = () =>
    run(async () => {
      const next = await addAlarm(label.trim(), when);
      setLabel('');
      setWhen(defaultTime());
      return next;
    });

  const confirmDelete = (alarm: Alarm) =>
    Alert.alert('Delete alarm?', alarm.label || formatWhen(alarm.at), [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => run(() => deleteAlarm(alarm.id)) },
    ]);

  return (
    <View style={styles.container}>
      <View style={styles.form}>
        <TextInput
          placeholder="Label (e.g. Renew passport)"
          placeholderTextColor="#888"
          value={label}
          onChangeText={setLabel}
          style={[styles.input, { color: text, borderColor: '#8884' }]}
        />
        {Platform.OS === 'android' ? (
          <View style={styles.row}>
            <Pressable style={[styles.chip, { borderColor: tint }]} onPress={() => pickAndroid('date')}>
              <Text>{when.toLocaleDateString('en-IN', { dateStyle: 'medium' })}</Text>
            </Pressable>
            <Pressable style={[styles.chip, { borderColor: tint }]} onPress={() => pickAndroid('time')}>
              <Text>{when.toLocaleTimeString('en-IN', { timeStyle: 'short' })}</Text>
            </Pressable>
          </View>
        ) : (
          <DateTimePicker
            value={when}
            mode="datetime"
            minimumDate={new Date()}
            onChange={(_, date) => date && setWhen(date)}
          />
        )}
        <Pressable style={[styles.button, { backgroundColor: '#2f95dc' }]} onPress={save}>
          <Text style={styles.buttonText}>Set alarm</Text>
        </Pressable>
      </View>

      <FlatList
        data={alarms}
        keyExtractor={(a) => a.id}
        contentContainerStyle={{ paddingBottom: 24 }}
        ListEmptyComponent={<Text style={styles.empty}>No alarms yet.</Text>}
        renderItem={({ item }) => {
          const past = isPast(item.at);
          return (
            <Pressable onLongPress={() => confirmDelete(item)} style={styles.item}>
              <View style={{ flex: 1, backgroundColor: 'transparent' }}>
                <Text style={[styles.itemTitle, past && styles.dim]}>{item.label || 'Alarm'}</Text>
                <Text style={[styles.itemSub, past && styles.dim]}>
                  {formatWhen(item.at)}
                  {past ? ' · done' : ''}
                </Text>
              </View>
              {!past && <Switch value={item.enabled} onValueChange={() => run(() => toggleAlarm(item.id))} />}
            </Pressable>
          );
        }}
      />
      <Text style={styles.hint}>Long-press an alarm to delete it.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16 },
  form: { gap: 12, paddingVertical: 16 },
  row: { flexDirection: 'row', gap: 12 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  chip: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  button: { borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#8886' },
  itemTitle: { fontSize: 17, fontWeight: '600' },
  itemSub: { fontSize: 14, opacity: 0.7, marginTop: 2 },
  dim: { opacity: 0.4 },
  empty: { textAlign: 'center', opacity: 0.6, marginTop: 32 },
  hint: { textAlign: 'center', opacity: 0.5, fontSize: 12, paddingVertical: 8 },
});
