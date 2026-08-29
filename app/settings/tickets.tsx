import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { SelectField, type SelectOption } from '../../src/components/SelectField';
import { formatYen, theme } from '../../src/lib/theme';
import { supabase } from '../../src/lib/supabase';
import { useSalonId } from '../../src/lib/useSalonId';
import type { Menu, TicketPlan } from '../../src/types/database';

interface TicketPlanRow extends TicketPlan {
  menus: { name: string } | null;
}

export default function TicketsSettingsScreen() {
  const salonId = useSalonId();
  const [plans, setPlans] = useState<TicketPlanRow[]>([]);
  const [menus, setMenus] = useState<Menu[]>([]);
  const [name, setName] = useState('');
  const [menuOption, setMenuOption] = useState<SelectOption | null>(null);
  const [totalCount, setTotalCount] = useState('');
  const [price, setPrice] = useState('');
  const [validDays, setValidDays] = useState('');

  const load = useCallback(async () => {
    if (!salonId) return;
    const { data } = await supabase
      .from('ticket_plans')
      .select('*, menus(name)')
      .eq('salon_id', salonId)
      .order('name');
    setPlans((data as unknown as TicketPlanRow[]) ?? []);
  }, [salonId]);

  useEffect(() => {
    if (!salonId) return;
    supabase.from('menus').select('*').eq('salon_id', salonId).eq('active', true).then(({ data }) => setMenus((data as Menu[]) ?? []));
  }, [salonId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleAdd = async () => {
    if (!salonId || !name.trim() || !totalCount || !price) {
      Alert.alert('プラン名・回数・価格を入力してください');
      return;
    }
    const { error } = await supabase.from('ticket_plans').insert({
      salon_id: salonId,
      name: name.trim(),
      menu_id: menuOption?.id ?? null,
      total_count: Number(totalCount),
      price: Number(price),
      valid_days: validDays ? Number(validDays) : null,
    });
    if (error) {
      Alert.alert('登録に失敗しました', error.message);
      return;
    }
    setName('');
    setTotalCount('');
    setPrice('');
    setValidDays('');
    setMenuOption(null);
    load();
  };

  return (
    <View style={styles.container}>
      <View style={styles.form}>
        <TextInput style={styles.field} placeholder="プラン名（例: カラー5回券）" value={name} onChangeText={setName} />
        <SelectField label="対象メニュー" value={menuOption} options={menus.map((m) => ({ id: m.id, label: m.name }))} onChange={setMenuOption} />
        <View style={styles.formRow}>
          <TextInput style={[styles.field, { flex: 1 }]} placeholder="回数" keyboardType="number-pad" value={totalCount} onChangeText={setTotalCount} />
          <TextInput style={[styles.field, { flex: 1 }]} placeholder="価格" keyboardType="number-pad" value={price} onChangeText={setPrice} />
        </View>
        <TextInput style={styles.field} placeholder="有効日数（空欄で無期限）" keyboardType="number-pad" value={validDays} onChangeText={setValidDays} />
        <Pressable style={styles.addButton} onPress={handleAdd}>
          <Text style={styles.addButtonText}>プランを追加</Text>
        </Pressable>
      </View>

      <FlatList
        data={plans}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.rowName}>{item.name}</Text>
            <Text style={styles.rowSub}>
              {item.menus?.name ?? '全メニュー対象'} / {item.total_count}回 / {formatYen(item.price)}
              {item.valid_days ? ` / ${item.valid_days}日間有効` : ''}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  form: { padding: 16, gap: 8, borderBottomWidth: 8, borderBottomColor: theme.colors.surface },
  formRow: { flexDirection: 'row', gap: 8 },
  field: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  addButton: { backgroundColor: theme.colors.primary, borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  addButtonText: { color: '#fff', fontWeight: '700' },
  listContent: { padding: 16 },
  row: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  rowName: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
});
