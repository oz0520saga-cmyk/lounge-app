import { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { supabase } from '../lib/supabase';
import { theme } from '../lib/theme';
import { useSalonId } from '../lib/useSalonId';
import type { Customer } from '../types/database';

interface Props {
  value: Customer | null;
  onChange: (customer: Customer) => void;
}

export function CustomerPicker({ value, onChange }: Props) {
  const salonId = useSalonId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Customer[]>([]);

  useEffect(() => {
    if (!open || !salonId) return;
    const timeout = setTimeout(async () => {
      let req = supabase.from('customers').select('*').eq('salon_id', salonId).limit(30);
      if (query.trim()) req = req.ilike('name', `%${query.trim()}%`);
      const { data } = await req.order('name');
      setResults((data as Customer[]) ?? []);
    }, 200);
    return () => clearTimeout(timeout);
  }, [open, query, salonId]);

  return (
    <View>
      <Pressable style={styles.field} onPress={() => setOpen(true)}>
        <Text style={value ? styles.fieldValue : styles.fieldPlaceholder}>
          {value ? value.name : '顧客を選択'}
        </Text>
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.modal}>
          <TextInput
            style={styles.search}
            placeholder="顧客名で検索"
            value={query}
            onChangeText={setQuery}
            autoFocus
          />
          <FlatList
            data={results}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <Pressable
                style={styles.row}
                onPress={() => {
                  onChange(item);
                  setOpen(false);
                  setQuery('');
                }}
              >
                <Text style={styles.rowName}>{item.name}</Text>
                {item.phone && <Text style={styles.rowSub}>{item.phone}</Text>}
              </Pressable>
            )}
            ListEmptyComponent={<Text style={styles.empty}>該当する顧客がいません</Text>}
          />
          <Pressable style={styles.close} onPress={() => setOpen(false)}>
            <Text style={styles.closeText}>閉じる</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  fieldValue: { fontSize: 16, color: theme.colors.text },
  fieldPlaceholder: { fontSize: 16, color: theme.colors.textMuted },
  modal: { flex: 1, paddingTop: 60, paddingHorizontal: 16, backgroundColor: '#fff' },
  search: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
    fontSize: 16,
  },
  row: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  rowName: { fontSize: 16, fontWeight: '600' },
  rowSub: { fontSize: 13, color: theme.colors.textMuted },
  empty: { textAlign: 'center', color: theme.colors.textMuted, marginTop: 40 },
  close: { paddingVertical: 16, alignItems: 'center' },
  closeText: { color: theme.colors.primary, fontWeight: '600', fontSize: 16 },
});
