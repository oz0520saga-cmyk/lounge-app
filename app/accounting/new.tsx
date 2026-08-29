import { useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AddItemModal, type AddItemOption } from '../../src/components/AddItemModal';
import { CustomerPicker } from '../../src/components/CustomerPicker';
import { supabase } from '../../src/lib/supabase';
import { POINT_EARN_RATE } from '../../src/lib/constants';
import { formatYen, theme } from '../../src/lib/theme';
import { useSalonId } from '../../src/lib/useSalonId';
import type {
  Coupon,
  Customer,
  CustomerTicket,
  Menu,
  PaymentMethod,
  Product,
} from '../../src/types/database';

interface CartItem {
  key: string;
  item_type: 'menu' | 'product' | 'ticket';
  reference_id: string | null;
  name: string;
  unit_price: number;
  quantity: number;
  ticketId?: string; // customer_tickets.id (回数券で消化する場合)
}

interface TicketRow extends CustomerTicket {
  ticket_plans: { name: string; menu_id: string | null } | null;
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: '現金',
  credit_card: 'クレジットカード',
  e_money: '電子マネー・QR決済',
  other: 'その他',
};

export default function NewSaleScreen() {
  const { reservationId, customerId } = useLocalSearchParams<{
    reservationId?: string;
    customerId?: string;
  }>();
  const salonId = useSalonId();
  const router = useRouter();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [menus, setMenus] = useState<Menu[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showMenuModal, setShowMenuModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [pointsToUse, setPointsToUse] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!salonId) return;
    supabase.from('menus').select('*').eq('salon_id', salonId).eq('active', true).then(({ data }) => setMenus((data as Menu[]) ?? []));
    supabase.from('products').select('*').eq('salon_id', salonId).eq('active', true).then(({ data }) => setProducts((data as Product[]) ?? []));
  }, [salonId]);

  useEffect(() => {
    if (customerId) {
      supabase.from('customers').select('*').eq('id', customerId).maybeSingle().then(({ data }) => {
        if (data) setCustomer(data as Customer);
      });
    }
  }, [customerId]);

  useEffect(() => {
    if (!customer) {
      setTickets([]);
      return;
    }
    supabase
      .from('customer_tickets')
      .select('*, ticket_plans(name, menu_id)')
      .eq('customer_id', customer.id)
      .gt('remaining_count', 0)
      .then(({ data }) => setTickets((data as unknown as TicketRow[]) ?? []));
  }, [customer]);

  const addMenu = (option: AddItemOption) => {
    const menu = menus.find((m) => m.id === option.id);
    if (!menu) return;
    setCart((prev) => [
      ...prev,
      { key: `${Date.now()}`, item_type: 'menu', reference_id: menu.id, name: menu.name, unit_price: menu.price, quantity: 1 },
    ]);
    setShowMenuModal(false);
  };

  const addProduct = (option: AddItemOption) => {
    const product = products.find((p) => p.id === option.id);
    if (!product) return;
    setCart((prev) => [
      ...prev,
      {
        key: `${Date.now()}`,
        item_type: 'product',
        reference_id: product.id,
        name: product.name,
        unit_price: product.cost_per_unit,
        quantity: 1,
      },
    ]);
    setShowProductModal(false);
  };

  const removeItem = (key: string) => setCart((prev) => prev.filter((i) => i.key !== key));

  const toggleTicket = (item: CartItem) => {
    const matching = tickets.find((t) => t.ticket_plans?.menu_id === item.reference_id);
    if (!matching) return;
    setCart((prev) =>
      prev.map((i) =>
        i.key === item.key
          ? i.ticketId
            ? { ...i, ticketId: undefined, unit_price: menus.find((m) => m.id === i.reference_id)?.price ?? i.unit_price }
            : { ...i, ticketId: matching.id, unit_price: 0 }
          : i
      )
    );
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unit_price * item.quantity, 0),
    [cart]
  );

  const couponDiscount = useMemo(() => {
    if (!appliedCoupon) return 0;
    if (appliedCoupon.discount_type === 'percent') {
      return Math.round((subtotal * appliedCoupon.discount_value) / 100);
    }
    return Math.min(appliedCoupon.discount_value, subtotal);
  }, [appliedCoupon, subtotal]);

  const pointsUsedNum = Math.max(0, Math.min(Number(pointsToUse) || 0, customer?.points ?? 0, subtotal - couponDiscount));
  const total = Math.max(subtotal - couponDiscount - pointsUsedNum, 0);
  const pointsEarned = Math.floor(total * POINT_EARN_RATE);

  const applyCoupon = async () => {
    if (!salonId || !couponCode.trim()) return;
    const { data, error } = await supabase
      .from('coupons')
      .select('*')
      .eq('salon_id', salonId)
      .eq('code', couponCode.trim())
      .eq('active', true)
      .maybeSingle();
    if (error || !data) {
      Alert.alert('クーポンが見つかりません');
      return;
    }
    const coupon = data as Coupon;
    const today = new Date().toISOString().slice(0, 10);
    if (coupon.valid_to && coupon.valid_to < today) {
      Alert.alert('このクーポンは有効期限切れです');
      return;
    }
    if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) {
      Alert.alert('このクーポンは利用上限に達しています');
      return;
    }
    setAppliedCoupon(coupon);
  };

  const handleSubmit = async () => {
    if (!salonId) return;
    if (cart.length === 0) {
      Alert.alert('会計項目を追加してください');
      return;
    }
    setSubmitting(true);
    const ticketUsage = cart
      .filter((i) => i.ticketId)
      .map((i) => ({ customer_ticket_id: i.ticketId, used_count: i.quantity }));

    const { error } = await supabase.rpc('create_sale', {
      p_salon_id: salonId,
      p_customer_id: customer?.id ?? null,
      p_reservation_id: reservationId ?? null,
      p_staff_id: null,
      p_items: cart.map((i) => ({
        item_type: i.item_type,
        reference_id: i.reference_id,
        name: i.name,
        unit_price: i.unit_price,
        quantity: i.quantity,
        amount: i.unit_price * i.quantity,
      })),
      p_payment_method: paymentMethod,
      p_discount_amount: couponDiscount,
      p_points_used: pointsUsedNum,
      p_points_earned: pointsEarned,
      p_coupon_id: appliedCoupon?.id ?? null,
      p_ticket_usage: ticketUsage,
    });

    setSubmitting(false);
    if (error) {
      Alert.alert('会計の登録に失敗しました', error.message);
      return;
    }
    Alert.alert('会計を登録しました', undefined, [{ text: 'OK', onPress: () => router.replace('/accounting') }]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.label}>顧客（任意）</Text>
      <CustomerPicker value={customer} onChange={setCustomer} />

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>会計項目</Text>
        <View style={styles.addButtons}>
          <Pressable style={styles.addButton} onPress={() => setShowMenuModal(true)}>
            <Text style={styles.addButtonText}>＋メニュー</Text>
          </Pressable>
          <Pressable style={styles.addButton} onPress={() => setShowProductModal(true)}>
            <Text style={styles.addButtonText}>＋商品</Text>
          </Pressable>
        </View>
      </View>

      {cart.map((item) => {
        const hasTicket = customer && tickets.some((t) => t.ticket_plans?.menu_id === item.reference_id);
        return (
          <View key={item.key} style={styles.cartRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cartName}>{item.name}</Text>
              <Text style={styles.cartPrice}>
                {formatYen(item.unit_price)} × {item.quantity}
                {item.ticketId ? '（回数券消化）' : ''}
              </Text>
            </View>
            {hasTicket && item.item_type === 'menu' && (
              <Pressable onPress={() => toggleTicket(item)} style={styles.ticketToggle}>
                <Text style={styles.ticketToggleText}>{item.ticketId ? '通常料金に戻す' : '回数券を使う'}</Text>
              </Pressable>
            )}
            <Pressable onPress={() => removeItem(item.key)}>
              <Text style={styles.removeText}>削除</Text>
            </Pressable>
          </View>
        );
      })}

      <Text style={styles.label}>クーポンコード</Text>
      <View style={styles.couponRow}>
        <TextInput
          style={[styles.field, { flex: 1 }]}
          value={couponCode}
          onChangeText={setCouponCode}
          autoCapitalize="characters"
          placeholder="COUPON2026"
        />
        <Pressable style={styles.couponApply} onPress={applyCoupon}>
          <Text style={styles.couponApplyText}>適用</Text>
        </Pressable>
      </View>
      {appliedCoupon && <Text style={styles.couponApplied}>適用中: {appliedCoupon.name}</Text>}

      {customer && customer.points > 0 && (
        <>
          <Text style={styles.label}>ポイント利用（保有 {customer.points}pt）</Text>
          <TextInput
            style={styles.field}
            value={pointsToUse}
            onChangeText={setPointsToUse}
            keyboardType="number-pad"
          />
        </>
      )}

      <Text style={styles.label}>支払方法</Text>
      <View style={styles.paymentRow}>
        {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((method) => (
          <Pressable
            key={method}
            style={[styles.paymentOption, paymentMethod === method && styles.paymentOptionActive]}
            onPress={() => setPaymentMethod(method)}
          >
            <Text style={paymentMethod === method ? styles.paymentTextActive : styles.paymentText}>
              {PAYMENT_LABELS[method]}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.summaryBox}>
        <SummaryRow label="小計" value={formatYen(subtotal)} />
        {couponDiscount > 0 && <SummaryRow label="クーポン割引" value={`-${formatYen(couponDiscount)}`} />}
        {pointsUsedNum > 0 && <SummaryRow label="ポイント利用" value={`-${formatYen(pointsUsedNum)}`} />}
        <SummaryRow label="合計" value={formatYen(total)} emphasize />
        {customer && <SummaryRow label="獲得予定ポイント" value={`${pointsEarned}pt`} />}
      </View>

      <Pressable style={[styles.submit, submitting && styles.submitDisabled]} onPress={handleSubmit} disabled={submitting}>
        {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>会計を確定</Text>}
      </Pressable>

      <AddItemModal
        visible={showMenuModal}
        title="メニューを選択"
        options={menus.map((m) => ({ id: m.id, label: m.name, sublabel: formatYen(m.price) }))}
        onSelect={addMenu}
        onClose={() => setShowMenuModal(false)}
      />
      <AddItemModal
        visible={showProductModal}
        title="商品を選択"
        options={products.map((p) => ({ id: p.id, label: p.name, sublabel: formatYen(p.cost_per_unit) }))}
        onSelect={addProduct}
        onClose={() => setShowProductModal(false)}
      />
    </ScrollView>
  );
}

function SummaryRow({ label, value, emphasize }: { label: string; value: string; emphasize?: boolean }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={emphasize ? styles.summaryLabelEmphasize : styles.summaryLabel}>{label}</Text>
      <Text style={emphasize ? styles.summaryValueEmphasize : styles.summaryValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16, paddingBottom: 80 },
  label: { fontSize: 13, color: theme.colors.textMuted, marginBottom: 4, marginTop: 16 },
  field: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  addButtons: { flexDirection: 'row', gap: 8 },
  addButton: {
    borderWidth: 1,
    borderColor: theme.colors.primary,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  addButtonText: { color: theme.colors.primary, fontSize: 13, fontWeight: '600' },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    gap: 8,
  },
  cartName: { fontSize: 15, fontWeight: '600' },
  cartPrice: { fontSize: 12, color: theme.colors.textMuted },
  ticketToggle: { paddingHorizontal: 4 },
  ticketToggleText: { fontSize: 11, color: theme.colors.primaryDark },
  removeText: { color: theme.colors.danger, fontSize: 13 },
  couponRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  couponApply: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  couponApplyText: { color: theme.colors.text, fontWeight: '600' },
  couponApplied: { color: theme.colors.success, fontSize: 13, marginTop: 4 },
  paymentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  paymentOption: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  paymentOptionActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  paymentText: { fontSize: 13, color: theme.colors.text },
  paymentTextActive: { fontSize: 13, color: '#fff', fontWeight: '700' },
  summaryBox: {
    marginTop: 24,
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  summaryLabel: { color: theme.colors.textMuted, fontSize: 14 },
  summaryValue: { fontSize: 14 },
  summaryLabelEmphasize: { fontSize: 17, fontWeight: '700' },
  summaryValueEmphasize: { fontSize: 17, fontWeight: '700', color: theme.colors.primaryDark },
  submit: {
    backgroundColor: theme.colors.primary,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  submitDisabled: { opacity: 0.6 },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
