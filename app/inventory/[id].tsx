import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { supabase } from '../../src/lib/supabase';
import { theme } from '../../src/lib/theme';
import { useSalonId } from '../../src/lib/useSalonId';
import type { Product, StockMovement } from '../../src/types/database';

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const salonId = useSalonId();
  const [product, setProduct] = useState<Product | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [usageQty, setUsageQty] = useState('');
  const [inQty, setInQty] = useState('');
  const [adjustQty, setAdjustQty] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: productData } = await supabase.from('products').select('*').eq('id', id).maybeSingle();
    setProduct(productData as Product);
    const { data: movementData } = await supabase
      .from('stock_movements')
      .select('*')
      .eq('product_id', id)
      .order('created_at', { ascending: false })
      .limit(20);
    setMovements((movementData as StockMovement[]) ?? []);
    setLoading(false);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const recordUsage = async () => {
    const qty = Number(usageQty);
    if (!salonId || !qty || qty <= 0) return;
    setSubmitting(true);
    const { error } = await supabase
      .from('product_usage_logs')
      .insert({ salon_id: salonId, product_id: id, quantity_used: qty });
    setSubmitting(false);
    if (error) {
      Alert.alert('記録に失敗しました', error.message);
      return;
    }
    setUsageQty('');
    load();
  };

  const recordStockIn = async () => {
    const qty = Number(inQty);
    if (!salonId || !qty || qty <= 0) return;
    setSubmitting(true);
    const { error } = await supabase
      .from('stock_movements')
      .insert({ salon_id: salonId, product_id: id, movement_type: 'in', quantity: qty, note: '入荷' });
    setSubmitting(false);
    if (error) {
      Alert.alert('記録に失敗しました', error.message);
      return;
    }
    setInQty('');
    load();
  };

  const recordAdjust = async () => {
    const qty = Number(adjustQty);
    if (!salonId || adjustQty === '' || Number.isNaN(qty)) return;
    setSubmitting(true);
    const { error } = await supabase
      .from('stock_movements')
      .insert({ salon_id: salonId, product_id: id, movement_type: 'adjust', quantity: qty, note: '棚卸調整' });
    setSubmitting(false);
    if (error) {
      Alert.alert('記録に失敗しました', error.message);
      return;
    }
    setAdjustQty('');
    load();
  };

  if (loading || !product) {
    return <ActivityIndicator style={styles.center} />;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.name}>{product.name}</Text>
      <Text style={styles.category}>{product.category ?? '未分類'}</Text>
      <Text style={styles.stock}>
        現在庫: {product.stock_qty} {product.unit}
      </Text>

      <View style={styles.formBox}>
        <Text style={styles.formTitle}>施術での使用を記録</Text>
        <View style={styles.formRow}>
          <TextInput
            style={[styles.field, { flex: 1 }]}
            keyboardType="decimal-pad"
            value={usageQty}
            onChangeText={setUsageQty}
            placeholder={`使用量（${product.unit}）`}
          />
          <Pressable style={styles.formButton} onPress={recordUsage} disabled={submitting}>
            <Text style={styles.formButtonText}>記録</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.formBox}>
        <Text style={styles.formTitle}>入荷を記録</Text>
        <View style={styles.formRow}>
          <TextInput
            style={[styles.field, { flex: 1 }]}
            keyboardType="decimal-pad"
            value={inQty}
            onChangeText={setInQty}
            placeholder={`入荷数（${product.unit}）`}
          />
          <Pressable style={styles.formButton} onPress={recordStockIn} disabled={submitting}>
            <Text style={styles.formButtonText}>記録</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.formBox}>
        <Text style={styles.formTitle}>棚卸で在庫数を修正</Text>
        <View style={styles.formRow}>
          <TextInput
            style={[styles.field, { flex: 1 }]}
            keyboardType="decimal-pad"
            value={adjustQty}
            onChangeText={setAdjustQty}
            placeholder="修正後の在庫数"
          />
          <Pressable style={styles.formButton} onPress={recordAdjust} disabled={submitting}>
            <Text style={styles.formButtonText}>記録</Text>
          </Pressable>
        </View>
      </View>

      <Text style={styles.sectionTitle}>入出庫履歴</Text>
      {movements.map((m) => (
        <View key={m.id} style={styles.movementRow}>
          <Text style={styles.movementDate}>{format(new Date(m.created_at), 'M/d HH:mm', { locale: ja })}</Text>
          <Text style={styles.movementType}>
            {m.movement_type === 'in' ? '入荷' : m.movement_type === 'out' ? '出庫' : '棚卸調整'}
          </Text>
          <Text style={styles.movementQty}>
            {m.movement_type === 'adjust' ? `→ ${m.quantity}` : `${m.movement_type === 'in' ? '+' : '-'}${m.quantity}`}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  center: { flex: 1, justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 60 },
  name: { fontSize: 24, fontWeight: '700' },
  category: { fontSize: 13, color: theme.colors.textMuted, marginTop: 2 },
  stock: { fontSize: 18, fontWeight: '700', color: theme.colors.primaryDark, marginTop: 8 },
  formBox: {
    marginTop: 16,
    backgroundColor: theme.colors.surface,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  formTitle: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  formRow: { flexDirection: 'row', gap: 8 },
  field: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  formButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 8,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  formButtonText: { color: '#fff', fontWeight: '700' },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginTop: 24, marginBottom: 8 },
  movementRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  movementDate: { fontSize: 12, color: theme.colors.textMuted },
  movementType: { fontSize: 13 },
  movementQty: { fontSize: 13, fontWeight: '700' },
});
