import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { uploadTreatmentPhoto } from '../../src/lib/uploadImage';
import { theme } from '../../src/lib/theme';
import { supabase } from '../../src/lib/supabase';
import { useSalonId } from '../../src/lib/useSalonId';
import type { SnsPlatform, SnsPost } from '../../src/types/database';

const PLATFORM_LABELS: Record<SnsPlatform, string> = {
  instagram: 'Instagram',
  line: 'LINE公式',
  twitter: 'X (Twitter)',
  other: 'その他',
};

export default function SnsSettingsScreen() {
  const salonId = useSalonId();
  const [posts, setPosts] = useState<SnsPost[]>([]);
  const [platform, setPlatform] = useState<SnsPlatform>('instagram');
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [scheduledAt, setScheduledAt] = useState<Date | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!salonId) return;
    const { data } = await supabase
      .from('sns_posts')
      .select('*')
      .eq('salon_id', salonId)
      .order('created_at', { ascending: false })
      .limit(30);
    setPosts((data as SnsPost[]) ?? []);
  }, [salonId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted || !salonId) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (result.canceled) return;
    setUploading(true);
    try {
      const url = await uploadTreatmentPhoto(result.assets[0].uri, salonId);
      setImageUrl(url);
    } catch (e) {
      Alert.alert('画像のアップロードに失敗しました', e instanceof Error ? e.message : undefined);
    } finally {
      setUploading(false);
    }
  };

  const handleAdd = async () => {
    if (!salonId || !content.trim()) {
      Alert.alert('投稿内容を入力してください');
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from('sns_posts').insert({
      salon_id: salonId,
      platform,
      content: content.trim(),
      image_url: imageUrl,
      scheduled_at: scheduledAt ? scheduledAt.toISOString() : null,
      status: scheduledAt ? 'scheduled' : 'draft',
    });
    setSubmitting(false);
    if (error) {
      Alert.alert('登録に失敗しました', error.message);
      return;
    }
    setContent('');
    setImageUrl(null);
    setScheduledAt(null);
    load();
  };

  return (
    <View style={styles.container}>
      <View style={styles.form}>
        <Text style={styles.note}>
          ここでは投稿の下書き・予約日時の管理のみ行います。実際の自動投稿には
          Instagram/LINE公式アカウントのAPI連携設定が別途必要です（README参照）。
        </Text>
        <View style={styles.platformRow}>
          {(Object.keys(PLATFORM_LABELS) as SnsPlatform[]).map((p) => (
            <Pressable
              key={p}
              style={[styles.platformOption, platform === p && styles.platformOptionActive]}
              onPress={() => setPlatform(p)}
            >
              <Text style={platform === p ? styles.platformTextActive : styles.platformText}>
                {PLATFORM_LABELS[p]}
              </Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          style={[styles.field, styles.multiline]}
          multiline
          placeholder="投稿文を入力"
          value={content}
          onChangeText={setContent}
        />
        {imageUrl && <Image source={{ uri: imageUrl }} style={styles.preview} />}
        <Pressable style={styles.secondaryButton} onPress={pickImage} disabled={uploading}>
          {uploading ? <ActivityIndicator /> : <Text style={styles.secondaryButtonText}>画像を選択</Text>}
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={() => setShowPicker(true)}>
          <Text style={styles.secondaryButtonText}>
            {scheduledAt ? format(scheduledAt, 'M月d日 HH:mm', { locale: ja }) : '投稿予定日時を設定（任意）'}
          </Text>
        </Pressable>
        {showPicker && (
          <DateTimePicker
            value={scheduledAt ?? new Date()}
            mode="datetime"
            onChange={(_, date) => {
              setShowPicker(false);
              if (date) setScheduledAt(date);
            }}
          />
        )}
        <Pressable style={[styles.addButton, submitting && styles.addButtonDisabled]} onPress={handleAdd} disabled={submitting}>
          {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.addButtonText}>下書きを保存</Text>}
        </Pressable>
      </View>

      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.rowName}>
              [{PLATFORM_LABELS[item.platform]}] {item.status === 'draft' ? '下書き' : item.status === 'scheduled' ? '予約済み' : item.status}
            </Text>
            <Text style={styles.rowContent} numberOfLines={2}>
              {item.content}
            </Text>
            {item.scheduled_at && (
              <Text style={styles.rowSub}>{format(new Date(item.scheduled_at), 'M月d日 HH:mm', { locale: ja })}投稿予定</Text>
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  form: { padding: 16, gap: 8, borderBottomWidth: 8, borderBottomColor: theme.colors.surface },
  note: { fontSize: 12, color: theme.colors.textMuted, marginBottom: 4 },
  platformRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  platformOption: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  platformOptionActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  platformText: { fontSize: 13 },
  platformTextActive: { fontSize: 13, color: '#fff', fontWeight: '700' },
  field: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  preview: { width: 100, height: 100, borderRadius: 8 },
  secondaryButton: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryButtonText: { fontSize: 13, color: theme.colors.text },
  addButton: { backgroundColor: theme.colors.primary, borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  addButtonDisabled: { opacity: 0.6 },
  addButtonText: { color: '#fff', fontWeight: '700' },
  listContent: { padding: 16 },
  row: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  rowName: { fontSize: 13, fontWeight: '700', color: theme.colors.primaryDark },
  rowContent: { fontSize: 14, marginTop: 2 },
  rowSub: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
});
