import { format, formatISO, startOfDay } from 'date-fns';
import { ja } from 'date-fns/locale';
import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { supabase } from '../../src/lib/supabase';
import { theme } from '../../src/lib/theme';
import { useSalonId } from '../../src/lib/useSalonId';
import type { Reservation, ReservationStatus } from '../../src/types/database';

interface ReservationRow extends Reservation {
  customers: { name: string } | null;
  menus: { name: string } | null;
  staff: { name: string } | null;
}

const STATUS_LABEL: Record<ReservationStatus, string> = {
  confirmed: '予約確定',
  completed: '完了',
  cancelled: 'キャンセル',
  no_show: '無断キャンセル',
};

const STATUS_COLOR: Record<ReservationStatus, string> = {
  confirmed: theme.colors.primary,
  completed: theme.colors.success,
  cancelled: theme.colors.textMuted,
  no_show: theme.colors.danger,
};

export default function ReservationsScreen() {
  const salonId = useSalonId();
  const router = useRouter();
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!salonId) return;
    setLoading(true);
    const from = formatISO(startOfDay(new Date()));
    const { data, error } = await supabase
      .from('reservations')
      .select('*, customers(name), menus(name), staff(name)')
      .eq('salon_id', salonId)
      .gte('start_at', from)
      .order('start_at', { ascending: true })
      .limit(50);
    if (!error && data) setReservations(data as unknown as ReservationRow[]);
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
        data={reservations}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        ListEmptyComponent={
          !loading ? <Text style={styles.empty}>今後の予約はまだありません</Text> : null
        }
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => router.push(`/reservation/${item.id}`)}>
            <View style={styles.cardHeader}>
              <Text style={styles.time}>
                {format(new Date(item.start_at), 'M/d(E) HH:mm', { locale: ja })}
              </Text>
              <Text style={[styles.status, { color: STATUS_COLOR[item.status] }]}>
                {STATUS_LABEL[item.status]}
              </Text>
            </View>
            <Text style={styles.customerName}>{item.customers?.name ?? '（顧客未設定）'}</Text>
            <Text style={styles.menuName}>
              {item.menus?.name ?? 'メニュー未設定'}
              {item.staff?.name ? ` / 担当: ${item.staff.name}` : ''}
            </Text>
          </Pressable>
        )}
      />
      {loading && reservations.length === 0 && (
        <ActivityIndicator style={StyleSheet.absoluteFill} />
      )}
      <Pressable style={styles.fab} onPress={() => router.push('/reservation/new')}>
        <Text style={styles.fabText}>＋ 新規予約</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  listContent: { padding: 16, paddingBottom: 96 },
  empty: { textAlign: 'center', color: theme.colors.textMuted, marginTop: 48 },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  time: { fontWeight: '700', fontSize: 15, color: theme.colors.text },
  status: { fontSize: 13, fontWeight: '600' },
  customerName: { fontSize: 17, fontWeight: '600', color: theme.colors.text },
  menuName: { fontSize: 13, color: theme.colors.textMuted, marginTop: 2 },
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
