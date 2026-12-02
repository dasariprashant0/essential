import { useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, TextInput } from 'react-native';

import { Text, View, useThemeColor } from '@/components/Themed';
import {
  CATEGORIES,
  Category,
  Expense,
  addExpense,
  deleteExpense,
  formatINR,
  loadExpenses,
  monthTotal,
} from '@/lib/finances';

export default function FinancesScreen() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState<Category>('Food');
  const text = useThemeColor({}, 'text');
  const tint = useThemeColor({}, 'tint');

  useEffect(() => {
    loadExpenses().then(setExpenses);
  }, []);

  const save = async () => {
    const value = Number(amount.replace(/,/g, ''));
    if (!Number.isFinite(value) || value <= 0) {
      Alert.alert('Enter an amount', 'Amount must be a number above zero.');
      return;
    }
    setExpenses(await addExpense(value, category, note.trim()));
    setAmount('');
    setNote('');
  };

  const confirmDelete = (e: Expense) =>
    Alert.alert('Delete expense?', `${formatINR(e.amount)} · ${e.category}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => setExpenses(await deleteExpense(e.id)) },
    ]);

  const inputStyle = [styles.input, { color: text, borderColor: '#8884' }];

  return (
    <View style={styles.container}>
      <View style={styles.summary}>
        <Text style={styles.summaryLabel}>
          This month ({new Date().toLocaleDateString('en-IN', { month: 'long' })})
        </Text>
        <Text style={styles.summaryValue}>{formatINR(monthTotal(expenses))}</Text>
      </View>

      <View style={styles.form}>
        <View style={styles.row}>
          <TextInput
            placeholder="₹ Amount"
            placeholderTextColor="#888"
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
            style={[inputStyle, { flex: 1 }]}
          />
          <TextInput
            placeholder="Note"
            placeholderTextColor="#888"
            value={note}
            onChangeText={setNote}
            style={[inputStyle, { flex: 2 }]}
          />
        </View>
        <View style={styles.chips}>
          {CATEGORIES.map((c) => (
            <Pressable
              key={c}
              onPress={() => setCategory(c)}
              style={[styles.chip, { borderColor: tint }, c === category && { backgroundColor: '#2f95dc' }]}>
              <Text style={c === category ? { color: '#fff' } : undefined}>{c}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable style={styles.button} onPress={save}>
          <Text style={styles.buttonText}>Add expense</Text>
        </Pressable>
      </View>

      <FlatList
        data={expenses}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ paddingBottom: 24 }}
        ListEmptyComponent={<Text style={styles.empty}>No expenses logged yet.</Text>}
        renderItem={({ item }) => (
          <Pressable onLongPress={() => confirmDelete(item)} style={styles.item}>
            <View style={{ flex: 1, backgroundColor: 'transparent' }}>
              <Text style={styles.itemTitle}>{item.note || item.category}</Text>
              <Text style={styles.itemSub}>
                {item.category} · {new Date(item.at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
              </Text>
            </View>
            <Text style={styles.itemAmount}>{formatINR(item.amount)}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16 },
  summary: { paddingTop: 16, backgroundColor: 'transparent' },
  summaryLabel: { opacity: 0.7 },
  summaryValue: { fontSize: 32, fontWeight: '700', marginTop: 4 },
  form: { gap: 12, paddingVertical: 16 },
  row: { flexDirection: 'row', gap: 12 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  button: { backgroundColor: '#2f95dc', borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#8886' },
  itemTitle: { fontSize: 17, fontWeight: '600' },
  itemSub: { fontSize: 14, opacity: 0.7, marginTop: 2 },
  itemAmount: { fontSize: 17, fontWeight: '600' },
  empty: { textAlign: 'center', opacity: 0.6, marginTop: 32 },
});
