import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { supabase } from '../../../src/lib/supabase';
import { theme } from '../../../src/lib/theme';
import { useSalonId } from '../../../src/lib/useSalonId';
import type { Customer } from '../../../src/types/database';

export default function CustomersScreen() {
  const salonId = useSalonId();
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!salonId) return;
    setLoading(true);
    let req = supabase.from('customers').select('*').eq('salon_id', salonId).limit(100);
    if (query.trim()) req = req.ilike('name', `%${query.trim()}%`);
    const { data } = await req.order('name');
    setCustomers((data as Customer[]) ?? []);
    setLoading(false);
  }, [salonId, query]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.search}
        placeholder="顧客名で検索"
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={load}
      />
      <FlatList
        data={customers}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        ListEmptyComponent={
          !loading ? <Text style={styles.empty}>顧客が登録されていません</Text> : null
        }
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => router.push(`/customer/${item.id}`)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.sub}>
                {item.phone ?? '電話番号未登録'}
                {item.last_visit_at
                  ? ` ・ 最終来店 ${format(new Date(item.last_visit_at), 'M/d', { locale: ja })}`
                  : ''}
              </Text>
            </View>
            <Text style={styles.points}>{item.points}pt</Text>
          </Pressable>
        )}
      />
      <Pressable style={styles.fab} onPress={() => router.push('/customer/new')}>
        <Text style={styles.fabText}>＋ 新規顧客</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  search: {
    margin: 16,
    marginBottom: 0,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
  },
  listContent: { padding: 16, paddingBottom: 96 },
  empty: { textAlign: 'center', color: theme.colors.textMuted, marginTop: 48 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  name: { fontSize: 17, fontWeight: '600' },
  sub: { fontSize: 13, color: theme.colors.textMuted, marginTop: 2 },
  points: { fontSize: 14, color: theme.colors.primaryDark, fontWeight: '700' },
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
