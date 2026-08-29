import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { SelectField, type SelectOption } from '../../src/components/SelectField';
import { supabase } from '../../src/lib/supabase';
import { theme } from '../../src/lib/theme';
import { uploadTreatmentPhoto } from '../../src/lib/uploadImage';
import { useSalonId } from '../../src/lib/useSalonId';
import type { Menu } from '../../src/types/database';

export default function NewTreatmentRecordScreen() {
  const { customerId } = useLocalSearchParams<{ customerId: string }>();
  const salonId = useSalonId();
  const router = useRouter();

  const [menus, setMenus] = useState<Menu[]>([]);
  const [menuOption, setMenuOption] = useState<SelectOption | null>(null);
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!salonId) return;
    supabase
      .from('menus')
      .select('*')
      .eq('salon_id', salonId)
      .eq('active', true)
      .then(({ data }) => setMenus((data as Menu[]) ?? []));
  }, [salonId]);

  const pickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('写真ライブラリへのアクセスを許可してください');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (result.canceled || !salonId) return;

    setUploadingPhoto(true);
    try {
      const url = await uploadTreatmentPhoto(result.assets[0].uri, salonId);
      setPhotos((prev) => [...prev, url]);
    } catch (e) {
      Alert.alert('写真のアップロードに失敗しました', e instanceof Error ? e.message : undefined);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async () => {
    if (!salonId || !customerId) return;
    setSubmitting(true);
    const { error } = await supabase.from('treatment_records').insert({
      salon_id: salonId,
      customer_id: customerId,
      menu_id: menuOption?.id ?? null,
      treatment_date: new Date().toISOString().slice(0, 10),
      notes: notes || null,
      photos: photos.map((url) => ({ url })),
    });
    await supabase
      .from('customers')
      .update({ last_visit_at: new Date().toISOString() })
      .eq('id', customerId);
    setSubmitting(false);
    if (error) {
      Alert.alert('登録に失敗しました', error.message);
      return;
    }
    router.back();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <SelectField
        label="メニュー"
        value={menuOption}
        options={menus.map((m) => ({ id: m.id, label: m.name }))}
        onChange={setMenuOption}
      />

      <Text style={styles.label}>施術メモ</Text>
      <TextInput
        style={[styles.field, styles.multiline]}
        multiline
        value={notes}
        onChangeText={setNotes}
        placeholder="使用した薬剤・カラー配合・仕上がりの様子など"
      />

      <Text style={styles.label}>写真（Before/After）</Text>
      <View style={styles.photoRow}>
        {photos.map((url) => (
          <Image key={url} source={{ uri: url }} style={styles.photo} />
        ))}
        <Pressable style={styles.addPhoto} onPress={pickPhoto} disabled={uploadingPhoto}>
          {uploadingPhoto ? <ActivityIndicator /> : <Text style={styles.addPhotoText}>＋写真</Text>}
        </Pressable>
      </View>

      <Pressable
        style={[styles.submit, submitting && styles.submitDisabled]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>施術記録を保存</Text>}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16, paddingBottom: 60 },
  label: { fontSize: 13, color: theme.colors.textMuted, marginBottom: 4, marginTop: 12 },
  field: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  photo: { width: 80, height: 80, borderRadius: 8 },
  addPhoto: {
    width: 80,
    height: 80,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addPhotoText: { color: theme.colors.textMuted, fontSize: 12 },
  submit: {
    backgroundColor: theme.colors.primary,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 32,
  },
  submitDisabled: { opacity: 0.6 },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
