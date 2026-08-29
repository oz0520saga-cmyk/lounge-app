import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';

import { SelectField, type SelectOption } from '../../src/components/SelectField';
import { supabase } from '../../src/lib/supabase';
import { theme } from '../../src/lib/theme';
import { useSalonId } from '../../src/lib/useSalonId';
import type { ExpenseCategory } from '../../src/types/database';

export default function NewExpenseScreen() {
  const salonId = useSalonId();
  const router = useRouter();
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [categoryOption, setCategoryOption] = useState<SelectOption | null>(null);
  const [amount, setAmount] = useState('');
  const [vendor, setVendor] = useState('');
  const [memo, setMemo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!salonId) return;
    supabase
      .from('expense_categories')
      .select('*')
      .eq('salon_id', salonId)
      .order('sort_order')
      .then(({ data }) => setCategories((data as ExpenseCategory[]) ?? []));
  }, [salonId]);

  const handleSubmit = async () => {
    const amountNum = Number(amount);
    if (!salonId || !amountNum) {
      Alert.alert('金額を入力してください');
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from('expenses').insert({
      salon_id: salonId,
      expense_date: new Date().toISOString().slice(0, 10),
      category_id: categoryOption?.id ?? null,
      amount: amountNum,
      vendor: vendor || null,
      memo: memo || null,
    });
    setSubmitting(false);
    if (error) {
      Alert.alert('登録に失敗しました', error.message);
      return;
    }
    router.back();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <SelectField
        label="経費カテゴリ"
        value={categoryOption}
        options={categories.map((c) => ({ id: c.id, label: c.name, sublabel: c.tax_category ?? undefined }))}
        onChange={setCategoryOption}
      />

      <Text style={styles.label}>金額 *</Text>
      <TextInput style={styles.field} value={amount} onChangeText={setAmount} keyboardType="number-pad" placeholder="3000" />

      <Text style={styles.label}>取引先</Text>
      <TextInput style={styles.field} value={vendor} onChangeText={setVendor} placeholder="〇〇美容ディーラー" />

      <Text style={styles.label}>メモ</Text>
      <TextInput style={[styles.field, styles.multiline]} multiline value={memo} onChangeText={setMemo} />

      <Pressable style={[styles.submit, submitting && styles.submitDisabled]} onPress={handleSubmit} disabled={submitting}>
        {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>記録する</Text>}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16, paddingBottom: 60 },
  label: { fontSize: 13, color: theme.colors.textMuted, marginBottom: 4, marginTop: 12 },
  field: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  multiline: { minHeight: 70, textAlignVertical: 'top' },
  submit: {
    backgroundColor: theme.colors.primary,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 32,
  },
  submitDisabled: { opacity: 0.6 },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
