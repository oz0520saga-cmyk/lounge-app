import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { theme } from '../../../src/lib/theme';
import { supabase } from '../../../src/lib/supabase';
import { useSalonId } from '../../../src/lib/useSalonId';
import type { Product } from '../../../src/types/database';

export default function InventoryScreen() {
  const salonId = useSalonId();
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!salonId) return;
    setLoading(true);
    const { data } = await supabase
      .from('products')
      .select('*')
      .eq('salon_id', salonId)
      .eq('active', true)
      .order('category')
      .order('name');
    setProducts((data as Product[]) ?? []);
    setLoading(false);
  }, [salonId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={products}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        ListEmptyComponent={!loading ? <Text style={styles.empty}>在庫が登録されていません</Text> : null}
        renderItem={({ item }) => {
          const low = item.stock_qty <= item.reorder_threshold;
          return (
            <Pressable style={styles.row} onPress={() => router.push(`/inventory/${item.id}`)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.category}>{item.category ?? '未分類'}</Text>
              </View>
              <Text style={[styles.stock, low && styles.stockLow]}>
                {item.stock_qty} {item.unit}
              </Text>
              {low && <Text style={styles.lowBadge}>要発注</Text>}
            </Pressable>
          );
        }}
      />
      <Pressable style={styles.fab} onPress={() => router.push('/inventory/new')}>
        <Text style={styles.fabText}>＋ 商品を追加</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  listContent: { padding: 16, paddingBottom: 96 },
  empty: { textAlign: 'center', color: theme.colors.textMuted, marginTop: 48 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    gap: 10,
  },
  name: { fontSize: 16, fontWeight: '600' },
  category: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
  stock: { fontSize: 15, fontWeight: '700' },
  stockLow: { color: theme.colors.danger },
  lowBadge: {
    fontSize: 11,
    color: '#fff',
    backgroundColor: theme.colors.danger,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 24,
    backgroundColor: theme.colors.primary,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 14,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  fabText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
