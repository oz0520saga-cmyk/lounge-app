import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { supabase } from '../../src/lib/supabase';
import { theme } from '../../src/lib/theme';
import type { Reservation, ReservationStatus } from '../../src/types/database';

interface ReservationDetail extends Reservation {
  customers: { id: string; name: string; phone: string | null } | null;
  menus: { name: string; price: number } | null;
  staff: { name: string } | null;
}

const STATUS_ACTIONS: { status: ReservationStatus; label: string }[] = [
  { status: 'completed', label: '施術完了にする' },
  { status: 'no_show', label: '無断キャンセルにする' },
  { status: 'cancelled', label: 'キャンセルにする' },
];

export default function ReservationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [reservation, setReservation] = useState<ReservationDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('reservations')
      .select('*, customers(id, name, phone), menus(name, price), staff(name)')
      .eq('id', id)
      .maybeSingle();
    setReservation(data as unknown as ReservationDetail);
    setLoading(false);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const updateStatus = async (status: ReservationStatus) => {
    const { error } = await supabase.from('reservations').update({ status }).eq('id', id);
    if (error) {
      Alert.alert('更新に失敗しました', error.message);
      return;
    }
    load();
  };

  if (loading || !reservation) {
    return <ActivityIndicator style={styles.center} />;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.dateText}>
        {format(new Date(reservation.start_at), 'yyyy年M月d日(E) HH:mm', { locale: ja })}
      </Text>

      <Pressable
        style={styles.customerRow}
        onPress={() => reservation.customers && router.push(`/customer/${reservation.customers.id}`)}
      >
        <Text style={styles.customerName}>{reservation.customers?.name ?? '（顧客未設定）'}</Text>
        {reservation.customers?.phone && (
          <Text style={styles.customerPhone}>{reservation.customers.phone}</Text>
        )}
      </Pressable>

      <View style={styles.infoBox}>
        <Text style={styles.infoLabel}>メニュー</Text>
        <Text style={styles.infoValue}>
          {reservation.menus?.name ?? '未設定'}
          {reservation.menus?.price ? `（¥${reservation.menus.price}）` : ''}
        </Text>
        <Text style={styles.infoLabel}>担当</Text>
        <Text style={styles.infoValue}>{reservation.staff?.name ?? '指名なし'}</Text>
        {reservation.notes && (
          <>
            <Text style={styles.infoLabel}>メモ</Text>
            <Text style={styles.infoValue}>{reservation.notes}</Text>
          </>
        )}
      </View>

      {reservation.status === 'confirmed' && (
        <View style={styles.actions}>
          {STATUS_ACTIONS.map((action) => (
            <Pressable
              key={action.status}
              style={styles.actionButton}
              onPress={() => updateStatus(action.status)}
            >
              <Text style={styles.actionText}>{action.label}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {reservation.customers && (
        <Pressable
          style={styles.checkoutButton}
          onPress={() =>
            router.push({
              pathname: '/accounting/new',
              params: { reservationId: reservation.id, customerId: reservation.customers!.id },
            })
          }
        >
          <Text style={styles.checkoutText}>この予約で会計する</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  center: { flex: 1, justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 60 },
  dateText: { fontSize: 16, color: theme.colors.textMuted, marginBottom: 8 },
  customerRow: { marginBottom: 16 },
  customerName: { fontSize: 24, fontWeight: '700' },
  customerPhone: { fontSize: 14, color: theme.colors.textMuted },
  infoBox: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  infoLabel: { fontSize: 12, color: theme.colors.textMuted, marginTop: 8 },
  infoValue: { fontSize: 16, color: theme.colors.text },
  actions: { marginTop: 24, gap: 10 },
  actionButton: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  actionText: { fontSize: 15, color: theme.colors.text },
  checkoutButton: {
    marginTop: 24,
    backgroundColor: theme.colors.primary,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  checkoutText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
