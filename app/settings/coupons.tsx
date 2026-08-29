import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { theme } from '../../src/lib/theme';
import { supabase } from '../../src/lib/supabase';
import { useSalonId } from '../../src/lib/useSalonId';
import type { Coupon, DiscountType } from '../../src/types/database';

export default function CouponsSettingsScreen() {
  const salonId = useSalonId();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('percent');
  const [discountValue, setDiscountValue] = useState('');

  const load = useCallback(async () => {
    if (!salonId) return;
    const { data } = await supabase.from('coupons').select('*').eq('salon_id', salonId).order('created_at', { ascending: false });
    setCoupons((data as Coupon[]) ?? []);
  }, [salonId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleAdd = async () => {
    if (!salonId || !code.trim() || !name.trim() || !discountValue) {
      Alert.alert('コード・名称・割引額を入力してください');
      return;
    }
    const { error } = await supabase.from('coupons').insert({
      salon_id: salonId,
      code: code.trim().toUpperCase(),
      name: name.trim(),
      discount_type: discountType,
      discount_value: Number(discountValue),
    });
    if (error) {
      Alert.alert('登録に失敗しました', error.message);
      return;
    }
    setCode('');
    setName('');
    setDiscountValue('');
    load();
  };

  return (
    <View style={styles.container}>
      <View style={styles.form}>
        <TextInput style={styles.field} placeholder="クーポンコード（例: WELCOME10）" autoCapitalize="characters" value={code} onChangeText={setCode} />
        <TextInput style={styles.field} placeholder="クーポン名" value={name} onChangeText={setName} />
        <View style={styles.typeRow}>
          <Pressable
            style={[styles.typeOption, discountType === 'percent' && styles.typeOptionActive]}
            onPress={() => setDiscountType('percent')}
          >
            <Text style={discountType === 'percent' ? styles.typeTextActive : styles.typeText}>割引率(%)</Text>
          </Pressable>
          <Pressable
            style={[styles.typeOption, discountType === 'amount' && styles.typeOptionActive]}
            onPress={() => setDiscountType('amount')}
          >
            <Text style={discountType === 'amount' ? styles.typeTextActive : styles.typeText}>金額(円)</Text>
          </Pressable>
        </View>
        <TextInput style={styles.field} placeholder="割引の値" keyboardType="number-pad" value={discountValue} onChangeText={setDiscountValue} />
        <Pressable style={styles.addButton} onPress={handleAdd}>
          <Text style={styles.addButtonText}>クーポンを追加</Text>
        </Pressable>
      </View>

      <FlatList
        data={coupons}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.rowName}>
              {item.code} - {item.name}
            </Text>
            <Text style={styles.rowSub}>
              {item.discount_type === 'percent' ? `${item.discount_value}%割引` : `${item.discount_value}円引き`} / 利用{item.used_count}回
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
  field: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeOption: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  typeOptionActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  typeText: { fontSize: 13 },
  typeTextActive: { fontSize: 13, color: '#fff', fontWeight: '700' },
  addButton: { backgroundColor: theme.colors.primary, borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  addButtonText: { color: '#fff', fontWeight: '700' },
  listContent: { padding: 16 },
  row: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  rowName: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
});
