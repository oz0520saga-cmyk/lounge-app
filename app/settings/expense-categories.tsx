import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { theme } from '../../src/lib/theme';
import { supabase } from '../../src/lib/supabase';
import { useSalonId } from '../../src/lib/useSalonId';
import type { ExpenseCategory } from '../../src/types/database';

export default function ExpenseCategoriesSettingsScreen() {
  const salonId = useSalonId();
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [name, setName] = useState('');
  const [taxCategory, setTaxCategory] = useState('');

  const load = useCallback(async () => {
    if (!salonId) return;
    const { data } = await supabase
      .from('expense_categories')
      .select('*')
      .eq('salon_id', salonId)
      .order('sort_order');
    setCategories((data as ExpenseCategory[]) ?? []);
  }, [salonId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleAdd = async () => {
    if (!salonId || !name.trim()) {
      Alert.alert('カテゴリ名を入力してください');
      return;
    }
    const { error } = await supabase.from('expense_categories').insert({
      salon_id: salonId,
      name: name.trim(),
      tax_category: taxCategory || null,
      sort_order: categories.length,
    });
    if (error) {
      Alert.alert('登録に失敗しました', error.message);
      return;
    }
    setName('');
    setTaxCategory('');
    load();
  };

  return (
    <View style={styles.container}>
      <View style={styles.form}>
        <TextInput style={styles.field} placeholder="カテゴリ名（例: 消耗品費）" value={name} onChangeText={setName} />
        <TextInput
          style={styles.field}
          placeholder="freee/MF勘定科目名（任意, 例: 消耗品費）"
          value={taxCategory}
          onChangeText={setTaxCategory}
        />
        <Pressable style={styles.addButton} onPress={handleAdd}>
          <Text style={styles.addButtonText}>カテゴリを追加</Text>
        </Pressable>
      </View>

      <FlatList
        data={categories}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.rowName}>{item.name}</Text>
            {item.tax_category && <Text style={styles.rowSub}>会計科目: {item.tax_category}</Text>}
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
  addButton: { backgroundColor: theme.colors.primary, borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  addButtonText: { color: '#fff', fontWeight: '700' },
  listContent: { padding: 16 },
  row: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  rowName: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
});
