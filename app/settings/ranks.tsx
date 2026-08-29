import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { theme } from '../../src/lib/theme';
import { supabase } from '../../src/lib/supabase';
import { useSalonId } from '../../src/lib/useSalonId';
import type { MembershipRank } from '../../src/types/database';

export default function RanksSettingsScreen() {
  const salonId = useSalonId();
  const [ranks, setRanks] = useState<MembershipRank[]>([]);
  const [name, setName] = useState('');
  const [minPoints, setMinPoints] = useState('');
  const [discountRate, setDiscountRate] = useState('');

  const load = useCallback(async () => {
    if (!salonId) return;
    const { data } = await supabase
      .from('membership_ranks')
      .select('*')
      .eq('salon_id', salonId)
      .order('sort_order');
    setRanks((data as MembershipRank[]) ?? []);
  }, [salonId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleAdd = async () => {
    if (!salonId || !name.trim()) {
      Alert.alert('ランク名を入力してください');
      return;
    }
    const { error } = await supabase.from('membership_ranks').insert({
      salon_id: salonId,
      name: name.trim(),
      min_points: Number(minPoints) || 0,
      discount_rate: Number(discountRate) || 0,
      sort_order: ranks.length,
    });
    if (error) {
      Alert.alert('登録に失敗しました', error.message);
      return;
    }
    setName('');
    setMinPoints('');
    setDiscountRate('');
    load();
  };

  return (
    <View style={styles.container}>
      <View style={styles.form}>
        <TextInput style={styles.field} placeholder="ランク名（例: ゴールド）" value={name} onChangeText={setName} />
        <View style={styles.formRow}>
          <TextInput style={[styles.field, { flex: 1 }]} placeholder="必要ポイント" keyboardType="number-pad" value={minPoints} onChangeText={setMinPoints} />
          <TextInput style={[styles.field, { flex: 1 }]} placeholder="割引率(%)" keyboardType="number-pad" value={discountRate} onChangeText={setDiscountRate} />
        </View>
        <Pressable style={styles.addButton} onPress={handleAdd}>
          <Text style={styles.addButtonText}>ランクを追加</Text>
        </Pressable>
      </View>

      <FlatList
        data={ranks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.rowName}>{item.name}</Text>
            <Text style={styles.rowSub}>
              {item.min_points}pt以上 / 割引{item.discount_rate}%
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
