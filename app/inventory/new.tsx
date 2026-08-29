import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';

import { supabase } from '../../src/lib/supabase';
import { theme } from '../../src/lib/theme';
import { useSalonId } from '../../src/lib/useSalonId';

export default function NewProductScreen() {
  const salonId = useSalonId();
  const router = useRouter();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [unit, setUnit] = useState('本');
  const [stockQty, setStockQty] = useState('0');
  const [reorderThreshold, setReorderThreshold] = useState('0');
  const [costPerUnit, setCostPerUnit] = useState('0');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!salonId || !name.trim()) {
      Alert.alert('商品名を入力してください');
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from('products').insert({
      salon_id: salonId,
      name: name.trim(),
      category: category || null,
      unit: unit || '個',
      stock_qty: Number(stockQty) || 0,
      reorder_threshold: Number(reorderThreshold) || 0,
      cost_per_unit: Number(costPerUnit) || 0,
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
      <Text style={styles.label}>商品名 *</Text>
      <TextInput style={styles.field} value={name} onChangeText={setName} placeholder="カラー剤（ブラウン）" />

      <Text style={styles.label}>カテゴリ</Text>
      <TextInput style={styles.field} value={category} onChangeText={setCategory} placeholder="カラー剤 / ジェル / 消耗品 など" />

      <Text style={styles.label}>単位</Text>
      <TextInput style={styles.field} value={unit} onChangeText={setUnit} placeholder="本・g・個 など" />

      <Text style={styles.label}>現在の在庫数</Text>
      <TextInput style={styles.field} value={stockQty} onChangeText={setStockQty} keyboardType="decimal-pad" />

      <Text style={styles.label}>発注アラートの閾値</Text>
      <TextInput style={styles.field} value={reorderThreshold} onChangeText={setReorderThreshold} keyboardType="decimal-pad" />

      <Text style={styles.label}>単価（原価）</Text>
      <TextInput style={styles.field} value={costPerUnit} onChangeText={setCostPerUnit} keyboardType="decimal-pad" />

      <Pressable style={[styles.submit, submitting && styles.submitDisabled]} onPress={handleSubmit} disabled={submitting}>
        {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>登録する</Text>}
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
