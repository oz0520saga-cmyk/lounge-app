import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { formatYen, theme } from '../../src/lib/theme';
import { supabase } from '../../src/lib/supabase';
import { useSalonId } from '../../src/lib/useSalonId';
import type { Menu } from '../../src/types/database';

export default function MenusSettingsScreen() {
  const salonId = useSalonId();
  const [menus, setMenus] = useState<Menu[]>([]);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [durationMin, setDurationMin] = useState('60');
  const [cycleDays, setCycleDays] = useState('');

  const load = useCallback(async () => {
    if (!salonId) return;
    const { data } = await supabase.from('menus').select('*').eq('salon_id', salonId).order('name');
    setMenus((data as Menu[]) ?? []);
  }, [salonId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleAdd = async () => {
    if (!salonId || !name.trim() || !price) {
      Alert.alert('メニュー名と価格を入力してください');
      return;
    }
    const { error } = await supabase.from('menus').insert({
      salon_id: salonId,
      name: name.trim(),
      price: Number(price),
      duration_min: Number(durationMin) || 60,
      recommended_cycle_days: cycleDays ? Number(cycleDays) : null,
    });
    if (error) {
      Alert.alert('登録に失敗しました', error.message);
      return;
    }
    setName('');
    setPrice('');
    setDurationMin('60');
    setCycleDays('');
    load();
  };

  return (
    <View style={styles.container}>
      <View style={styles.form}>
        <TextInput style={styles.field} placeholder="メニュー名（例: カット）" value={name} onChangeText={setName} />
        <View style={styles.formRow}>
          <TextInput style={[styles.field, { flex: 1 }]} placeholder="価格" keyboardType="number-pad" value={price} onChangeText={setPrice} />
          <TextInput style={[styles.field, { flex: 1 }]} placeholder="所要時間(分)" keyboardType="number-pad" value={durationMin} onChangeText={setDurationMin} />
        </View>
        <TextInput
          style={styles.field}
          placeholder="推奨来店サイクル(日) 例: カラー35日"
          keyboardType="number-pad"
          value={cycleDays}
          onChangeText={setCycleDays}
        />
        <Pressable style={styles.addButton} onPress={handleAdd}>
          <Text style={styles.addButtonText}>メニューを追加</Text>
        </Pressable>
      </View>

      <FlatList
        data={menus}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowName}>{item.name}</Text>
              <Text style={styles.rowSub}>
                {formatYen(item.price)} / {item.duration_min}分
                {item.recommended_cycle_days ? ` / 推奨サイクル${item.recommended_cycle_days}日` : ''}
              </Text>
            </View>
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
