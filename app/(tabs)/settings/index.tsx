import { useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../../../src/contexts/AuthContext';
import { theme } from '../../../src/lib/theme';

const MENU_ITEMS: { label: string; path: string; description: string }[] = [
  { label: 'メニュー管理', path: '/settings/menus', description: '施術メニュー・価格・来店サイクル' },
  { label: '会員ランク管理', path: '/settings/ranks', description: 'ランクごとの割引率' },
  { label: '回数券プラン管理', path: '/settings/tickets', description: '回数券の種類と価格' },
  { label: 'クーポン管理', path: '/settings/coupons', description: 'クーポンコードの発行' },
  { label: '経費カテゴリ管理', path: '/settings/expense-categories', description: '確定申告向けの科目対応' },
  { label: 'SNS投稿の下書き', path: '/settings/sns', description: '投稿内容の管理（自動投稿は別途設定）' },
];

export default function SettingsScreen() {
  const router = useRouter();
  const { staff, signOut } = useAuth();

  const handleSignOut = () => {
    Alert.alert('ログアウトしますか？', undefined, [
      { text: 'キャンセル', style: 'cancel' },
      { text: 'ログアウト', style: 'destructive', onPress: signOut },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {staff && (
        <View style={styles.profileBox}>
          <Text style={styles.profileName}>{staff.name}</Text>
          <Text style={styles.profileRole}>{staff.role === 'owner' ? 'オーナー' : 'スタッフ'}</Text>
        </View>
      )}

      {MENU_ITEMS.map((item) => (
        <Pressable key={item.path} style={styles.row} onPress={() => router.push(item.path as never)}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowLabel}>{item.label}</Text>
            <Text style={styles.rowDescription}>{item.description}</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      ))}

      <Pressable style={styles.signOutButton} onPress={handleSignOut}>
        <Text style={styles.signOutText}>ログアウト</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16, paddingBottom: 60 },
  profileBox: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  profileName: { fontSize: 18, fontWeight: '700' },
  profileRole: { fontSize: 13, color: theme.colors.textMuted, marginTop: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  rowLabel: { fontSize: 16, fontWeight: '600' },
  rowDescription: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
  chevron: { fontSize: 20, color: theme.colors.textMuted },
  signOutButton: { marginTop: 32, alignItems: 'center', paddingVertical: 14 },
  signOutText: { color: theme.colors.danger, fontWeight: '600', fontSize: 15 },
});
