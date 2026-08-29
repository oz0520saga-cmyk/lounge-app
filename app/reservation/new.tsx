import DateTimePicker from '@react-native-community/datetimepicker';
import { addMinutes, format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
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

import { CustomerPicker } from '../../src/components/CustomerPicker';
import { SelectField, type SelectOption } from '../../src/components/SelectField';
import { supabase } from '../../src/lib/supabase';
import { theme } from '../../src/lib/theme';
import { useSalonId } from '../../src/lib/useSalonId';
import type { Customer, Menu, Staff } from '../../src/types/database';

export default function NewReservationScreen() {
  const salonId = useSalonId();
  const router = useRouter();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [menuOption, setMenuOption] = useState<SelectOption | null>(null);
  const [staffOption, setStaffOption] = useState<SelectOption | null>(null);
  const [menus, setMenus] = useState<Menu[]>([]);
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [startAt, setStartAt] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!salonId) return;
    supabase
      .from('menus')
      .select('*')
      .eq('salon_id', salonId)
      .eq('active', true)
      .then(({ data }) => setMenus((data as Menu[]) ?? []));
    supabase
      .from('staff')
      .select('*')
      .eq('salon_id', salonId)
      .eq('active', true)
      .then(({ data }) => setStaffList((data as Staff[]) ?? []));
  }, [salonId]);

  const selectedMenu = menus.find((m) => m.id === menuOption?.id) ?? null;

  const handleSubmit = async () => {
    if (!salonId || !customer) {
      Alert.alert('顧客を選択してください');
      return;
    }
    setSubmitting(true);
    const duration = selectedMenu?.duration_min ?? 60;
    const { error } = await supabase.from('reservations').insert({
      salon_id: salonId,
      customer_id: customer.id,
      staff_id: staffOption?.id ?? null,
      menu_id: menuOption?.id ?? null,
      start_at: startAt.toISOString(),
      end_at: addMinutes(startAt, duration).toISOString(),
      status: 'confirmed',
      notes: notes || null,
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
      <Text style={styles.label}>顧客</Text>
      <CustomerPicker value={customer} onChange={setCustomer} />

      <SelectField
        label="メニュー"
        value={menuOption}
        options={menus.map((m) => ({ id: m.id, label: m.name, sublabel: `¥${m.price} / ${m.duration_min}分` }))}
        onChange={setMenuOption}
      />

      <SelectField
        label="担当スタッフ"
        value={staffOption}
        options={staffList.map((s) => ({ id: s.id, label: s.name }))}
        onChange={setStaffOption}
        placeholder="指名なし"
      />

      <Text style={styles.label}>予約日時</Text>
      <Pressable style={styles.field} onPress={() => setShowPicker(true)}>
        <Text style={styles.fieldValue}>
          {format(startAt, 'yyyy年M月d日(E) HH:mm', { locale: ja })}
        </Text>
      </Pressable>
      {showPicker && (
        <DateTimePicker
          value={startAt}
          mode="datetime"
          onChange={(_, date) => {
            setShowPicker(false);
            if (date) setStartAt(date);
          }}
        />
      )}

      <Text style={styles.label}>メモ</Text>
      <TextInput
        style={[styles.field, styles.multiline]}
        multiline
        value={notes}
        onChangeText={setNotes}
        placeholder="要望や注意事項など"
      />

      <Pressable
        style={[styles.submit, submitting && styles.submitDisabled]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>予約を登録</Text>}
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
  },
  fieldValue: { fontSize: 16, color: theme.colors.text },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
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
