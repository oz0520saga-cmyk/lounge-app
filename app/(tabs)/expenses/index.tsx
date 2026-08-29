import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { buildExpenseCsv, exportAndShareCsv } from '../../../src/lib/csvExport';
import { formatYen, theme } from '../../../src/lib/theme';
import { supabase } from '../../../src/lib/supabase';
import { useSalonId } from '../../../src/lib/useSalonId';
import type { Expense } from '../../../src/types/database';

interface ExpenseRow extends Expense {
  expense_categories: { name: string; tax_category: string | null } | null;
}

export default function ExpensesScreen() {
  const salonId = useSalonId();
  const router = useRouter();
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!salonId) return;
    setLoading(true);
    const from = format(new Date(), 'yyyy-MM-01');
    const { data } = await supabase
      .from('expenses')
      .select('*, expense_categories(name, tax_category)')
      .eq('salon_id', salonId)
      .gte('expense_date', from)
      .order('expense_date', { ascending: false });
    setExpenses((data as unknown as ExpenseRow[]) ?? []);
    setLoading(false);
  }, [salonId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const totalThisMonth = useMemo(() => expenses.reduce((sum, e) => sum + e.amount, 0), [expenses]);

  const handleExport = async () => {
    if (expenses.length === 0) {
      Alert.alert('エクスポートする経費データがありません');
      return;
    }
    const csv = buildExpenseCsv(
      expenses.map((e) => ({
        date: e.expense_date,
        category: e.expense_categories?.tax_category ?? e.expense_categories?.name ?? '未分類',
        amount: e.amount,
        vendor: e.vendor ?? '',
        memo: e.memo ?? '',
      }))
    );
    await exportAndShareCsv(csv, `expenses_${format(new Date(), 'yyyyMM')}.csv`);
  };

  return (
    <View style={styles.container}>
      <View style={styles.summaryBar}>
        <View>
          <Text style={styles.summaryLabel}>今月の経費合計</Text>
          <Text style={styles.summaryValue}>{formatYen(totalThisMonth)}</Text>
        </View>
        <Pressable style={styles.exportButton} onPress={handleExport}>
          <Text style={styles.exportButtonText}>CSVエクスポート</Text>
        </Pressable>
      </View>
      <FlatList
        data={expenses}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        ListEmptyComponent={!loading ? <Text style={styles.empty}>今月の経費はまだありません</Text> : null}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.vendor}>{item.vendor || item.expense_categories?.name || '経費'}</Text>
              <Text style={styles.meta}>
                {format(new Date(item.expense_date), 'M/d', { locale: ja })}
                {item.expense_categories?.name ? ` ・ ${item.expense_categories.name}` : ''}
              </Text>
            </View>
            <Text style={styles.amount}>{formatYen(item.amount)}</Text>
          </View>
        )}
      />
      <Pressable style={styles.fab} onPress={() => router.push('/expenses/new')}>
        <Text style={styles.fabText}>＋ 経費を記録</Text>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: { fontSize: 13, color: theme.colors.textMuted },
  summaryValue: { fontSize: 24, fontWeight: '700', marginTop: 4 },
  exportButton: {
    borderWidth: 1,
    borderColor: theme.colors.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  exportButtonText: { color: theme.colors.primary, fontWeight: '600', fontSize: 13 },
  listContent: { padding: 16, paddingBottom: 96 },
  empty: { textAlign: 'center', color: theme.colors.textMuted, marginTop: 48 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  vendor: { fontSize: 15, fontWeight: '600' },
  meta: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
  amount: { fontSize: 15, fontWeight: '700' },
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
