import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../lib/theme';

export interface AddItemOption {
  id: string;
  label: string;
  sublabel?: string;
}

interface Props {
  visible: boolean;
  title: string;
  options: AddItemOption[];
  onSelect: (option: AddItemOption) => void;
  onClose: () => void;
}

export function AddItemModal({ visible, title, options, onSelect, onClose }: Props) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.modal}>
        <Text style={styles.title}>{title}</Text>
        <FlatList
          data={options}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Pressable style={styles.row} onPress={() => onSelect(item)}>
              <Text style={styles.rowName}>{item.label}</Text>
              {item.sublabel && <Text style={styles.rowSub}>{item.sublabel}</Text>}
            </Pressable>
          )}
          ListEmptyComponent={<Text style={styles.empty}>登録されている項目がありません</Text>}
        />
        <Pressable style={styles.close} onPress={onClose}>
          <Text style={styles.closeText}>閉じる</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, paddingTop: 60, paddingHorizontal: 16, backgroundColor: '#fff' },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  row: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  rowName: { fontSize: 16, fontWeight: '600' },
  rowSub: { fontSize: 13, color: theme.colors.textMuted },
  empty: { textAlign: 'center', color: theme.colors.textMuted, marginTop: 40 },
  close: { paddingVertical: 16, alignItems: 'center' },
  closeText: { color: theme.colors.primary, fontWeight: '600', fontSize: 16 },
});
