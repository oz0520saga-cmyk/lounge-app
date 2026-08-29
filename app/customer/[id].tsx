import { addDays, format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AddItemModal, type AddItemOption } from '../../src/components/AddItemModal';
import { computeNextVisitRecommendation } from '../../src/features/customers/recommendation';
import { formatYen } from '../../src/lib/theme';
import { supabase } from '../../src/lib/supabase';
import { theme } from '../../src/lib/theme';
import type {
  Customer,
  CustomerTicket,
  MembershipRank,
  TicketPlan,
  TreatmentRecord,
} from '../../src/types/database';

interface TreatmentRow extends TreatmentRecord {
  menus: { name: string; recommended_cycle_days: number | null } | null;
}

interface TicketRow extends CustomerTicket {
  ticket_plans: { name: string } | null;
}

export default function CustomerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [rank, setRank] = useState<MembershipRank | null>(null);
  const [treatments, setTreatments] = useState<TreatmentRow[]>([]);
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [ticketPlans, setTicketPlans] = useState<TicketPlan[]>([]);
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: customerData } = await supabase
      .from('customers')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    setCustomer(customerData as Customer);

    if (customerData?.rank_id) {
      const { data: rankData } = await supabase
        .from('membership_ranks')
        .select('*')
        .eq('id', customerData.rank_id)
        .maybeSingle();
      setRank(rankData as MembershipRank);
    } else {
      setRank(null);
    }

    const { data: treatmentData } = await supabase
      .from('treatment_records')
      .select('*, menus(name, recommended_cycle_days)')
      .eq('customer_id', id)
      .order('treatment_date', { ascending: false })
      .limit(20);
    setTreatments((treatmentData as unknown as TreatmentRow[]) ?? []);

    const { data: ticketData } = await supabase
      .from('customer_tickets')
      .select('*, ticket_plans(name)')
      .eq('customer_id', id)
      .gt('remaining_count', 0);
    setTickets((ticketData as unknown as TicketRow[]) ?? []);

    setLoading(false);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    if (!customer) return;
    supabase
      .from('ticket_plans')
      .select('*')
      .eq('salon_id', customer.salon_id)
      .eq('active', true)
      .then(({ data }) => setTicketPlans((data as TicketPlan[]) ?? []));
  }, [customer]);

  const purchaseTicket = async (option: AddItemOption) => {
    const plan = ticketPlans.find((p) => p.id === option.id);
    if (!plan || !customer) return;
    const { error } = await supabase.from('customer_tickets').insert({
      salon_id: customer.salon_id,
      customer_id: customer.id,
      ticket_plan_id: plan.id,
      remaining_count: plan.total_count,
      expires_at: plan.valid_days ? addDays(new Date(), plan.valid_days).toISOString() : null,
    });
    setShowTicketModal(false);
    if (error) {
      Alert.alert('回数券の登録に失敗しました', error.message);
      return;
    }
    load();
  };

  if (loading || !customer) {
    return <ActivityIndicator style={styles.center} />;
  }

  const latestTreatment = treatments[0];
  const recommendation = latestTreatment
    ? computeNextVisitRecommendation(
        latestTreatment.treatment_date,
        latestTreatment.menus?.recommended_cycle_days
      )
    : null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.name}>{customer.name}</Text>
      {customer.name_kana && <Text style={styles.kana}>{customer.name_kana}</Text>}

      <View style={styles.badgeRow}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{customer.points}pt</Text>
        </View>
        {rank && (
          <View style={[styles.badge, styles.rankBadge]}>
            <Text style={styles.badgeText}>{rank.name}</Text>
          </View>
        )}
      </View>

      {recommendation && (
        <View style={[styles.recommendationBox, recommendation.isOverdue && styles.recommendationDue]}>
          <Text style={styles.recommendationText}>
            {recommendation.isOverdue
              ? `そろそろ次回来店のご案内時期です（目安: ${format(recommendation.dueDate, 'M月d日', { locale: ja })}）`
              : `次回来店の目安: ${format(recommendation.dueDate, 'M月d日', { locale: ja })}（あと${recommendation.daysUntilDue}日）`}
          </Text>
        </View>
      )}

      <View style={styles.infoBox}>
        {customer.phone && <InfoRow label="電話番号" value={customer.phone} />}
        {customer.email && <InfoRow label="メール" value={customer.email} />}
        {customer.allergy_info && <InfoRow label="アレルギー・注意事項" value={customer.allergy_info} warn />}
        {customer.notes && <InfoRow label="メモ" value={customer.notes} />}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>回数券</Text>
          {ticketPlans.length > 0 && (
            <Pressable onPress={() => setShowTicketModal(true)}>
              <Text style={styles.addLink}>＋回数券を購入</Text>
            </Pressable>
          )}
        </View>
        {tickets.length === 0 && <Text style={styles.empty}>保有している回数券はありません</Text>}
        {tickets.map((t) => (
          <View key={t.id} style={styles.ticketRow}>
            <Text style={styles.ticketName}>{t.ticket_plans?.name ?? '回数券'}</Text>
            <Text style={styles.ticketCount}>残り {t.remaining_count} 回</Text>
          </View>
        ))}
      </View>

      <AddItemModal
        visible={showTicketModal}
        title="購入する回数券プランを選択"
        options={ticketPlans.map((p) => ({ id: p.id, label: p.name, sublabel: `${p.total_count}回 / ${formatYen(p.price)}` }))}
        onSelect={purchaseTicket}
        onClose={() => setShowTicketModal(false)}
      />

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>施術履歴</Text>
          <Pressable onPress={() => router.push({ pathname: '/treatment/new', params: { customerId: id } })}>
            <Text style={styles.addLink}>＋記録を追加</Text>
          </Pressable>
        </View>
        {treatments.length === 0 && <Text style={styles.empty}>施術記録はまだありません</Text>}
        {treatments.map((t) => (
          <View key={t.id} style={styles.treatmentCard}>
            <Text style={styles.treatmentDate}>
              {format(new Date(t.treatment_date), 'yyyy年M月d日', { locale: ja })}
              {t.menus?.name ? `　${t.menus.name}` : ''}
            </Text>
            {t.notes && <Text style={styles.treatmentNotes}>{t.notes}</Text>}
            {t.photos.length > 0 && (
              <ScrollView horizontal style={styles.photoScroll}>
                {t.photos.map((p) => (
                  <Image key={p.url} source={{ uri: p.url }} style={styles.treatmentPhoto} />
                ))}
              </ScrollView>
            )}
          </View>
        ))}
      </View>

      <Pressable
        style={styles.reservationButton}
        onPress={() => router.push('/reservation/new')}
      >
        <Text style={styles.reservationButtonText}>この顧客の予約を作成</Text>
      </Pressable>
    </ScrollView>
  );
}

function InfoRow({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, warn && styles.infoValueWarn]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  center: { flex: 1, justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 60 },
  name: { fontSize: 26, fontWeight: '700' },
  kana: { fontSize: 13, color: theme.colors.textMuted, marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  badge: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  rankBadge: { backgroundColor: '#f3e6ec' },
  badgeText: { fontSize: 13, fontWeight: '600', color: theme.colors.primaryDark },
  recommendationBox: {
    marginTop: 16,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#eef6f0',
  },
  recommendationDue: { backgroundColor: '#fdeeee' },
  recommendationText: { fontSize: 13, color: theme.colors.text },
  infoBox: { marginTop: 16, gap: 8 },
  infoRow: { flexDirection: 'row' },
  infoLabel: { width: 120, fontSize: 13, color: theme.colors.textMuted },
  infoValue: { flex: 1, fontSize: 14, color: theme.colors.text },
  infoValueWarn: { color: theme.colors.danger, fontWeight: '600' },
  section: { marginTop: 24 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  addLink: { color: theme.colors.primary, fontWeight: '600' },
  empty: { color: theme.colors.textMuted, marginTop: 8 },
  ticketRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  ticketName: { fontSize: 14 },
  ticketCount: { fontSize: 14, fontWeight: '600', color: theme.colors.primaryDark },
  treatmentCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  treatmentDate: { fontWeight: '600', fontSize: 14 },
  treatmentNotes: { fontSize: 13, color: theme.colors.text, marginTop: 4 },
  photoScroll: { marginTop: 8 },
  treatmentPhoto: { width: 70, height: 70, borderRadius: 6, marginRight: 8 },
  reservationButton: {
    marginTop: 32,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  reservationButtonText: { color: theme.colors.primary, fontWeight: '700', fontSize: 15 },
});
