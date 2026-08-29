import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { formatYen, theme } from '../../../src/lib/theme';
import { supabase } from '../../../src/lib/supabase';
import { useSalonId } from '../../../src/lib/useSalonId';
import type { Sale } from '../../../src/types/database';

interface SaleRow extends Sale {
  customers: { name: string } | null;
}

export default function AccountingScreen() {
  const salonId = useSalonId();
  const router = useRouter();
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!salonId) return;
    setLoading(true);
    const today = new Date().toISOString().slice(0, 10);
    const { data } = await supabase
      .from('sales')
      .select('*, customers(name)')
      .eq('salon_id', salonId)
      .eq('sale_date', today)
      .order('created_at', { ascending: false });
    setSales((data as unknown as SaleRow[]) ?? []);
    setLoading(false);
  }, [salonId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const totalToday = useMemo(() => sales.reduce((sum, s) => sum + s.total_amount, 0), [sales]);

  return (
    <View style={styles.container}>
      <View style={styles.summaryBar}>
        <Text style={styles.summaryLabel}>本日の売上</Text>
        <Text style={styles.summaryValue}>{formatYen(totalToday)}</Text>
      </View>
      <FlatList
        data={sales}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        ListEmptyComponent={!loading ? <Text style={styles.empty}>本日の会計はまだありません</Text> : null}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={styles.customerName}>{item.customers?.name ?? '顧客未設定'}</Text>
              <Text style={styles.time}>{format(new Date(item.created_at), 'HH:mm', { locale: ja })}</Text>
            </View>
            <Text style={styles.amount}>{formatYen(item.total_amount)}</Text>
          </View>
        )}
      />
      <Pressable style={styles.fab} onPress={() => router.push('/accounting/new')}>
        <Text style={styles.fabText}>＋ 新規会計</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  summaryBar: {
    backgroundColor: theme.colors.surface,
    margin: 16,
    marginBottom: 0,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  summaryLabel: { fontSize: 13, color: theme.colors.textMuted },
  summaryValue: { fontSize: 28, fontWeight: '700', color: theme.colors.primaryDark, marginTop: 4 },
  listContent: { padding: 16, paddingBottom: 96 },
  empty: { textAlign: 'center', color: theme.colors.textMuted, marginTop: 48 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  customerName: { fontSize: 15, fontWeight: '600' },
  time: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
  amount: { fontSize: 16, fontWeight: '700' },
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
