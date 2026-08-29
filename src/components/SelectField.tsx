import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';

import { theme } from '../lib/theme';

export interface SelectOption {
  id: string;
  label: string;
  sublabel?: string;
}

interface Props {
  label: string;
  value: SelectOption | null;
  options: SelectOption[];
  onChange: (option: SelectOption) => void;
  placeholder?: string;
}

export function SelectField({ label, value, options, onChange, placeholder }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <Pressable style={styles.field} onPress={() => setOpen(true)}>
        <Text style={value ? styles.fieldValue : styles.fieldPlaceholder}>
          {value ? value.label : (placeholder ?? '選択してください')}
        </Text>
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>{label}</Text>
          <FlatList
            data={options}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <Pressable
                style={styles.row}
                onPress={() => {
                  onChange(item);
                  setOpen(false);
                }}
              >
                <Text style={styles.rowName}>{item.label}</Text>
                {item.sublabel && <Text style={styles.rowSub}>{item.sublabel}</Text>}
              </Pressable>
            )}
            ListEmptyComponent={<Text style={styles.empty}>選択肢がありません</Text>}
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
  label: { fontSize: 13, color: theme.colors.textMuted, marginBottom: 4, marginTop: 12 },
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
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  row: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  rowName: { fontSize: 16, fontWeight: '600' },
  rowSub: { fontSize: 13, color: theme.colors.textMuted },
  empty: { textAlign: 'center', color: theme.colors.textMuted, marginTop: 40 },
  close: { paddingVertical: 16, alignItems: 'center' },
  closeText: { color: theme.colors.primary, fontWeight: '600', fontSize: 16 },
});
