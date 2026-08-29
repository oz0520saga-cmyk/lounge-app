import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';

import { supabase } from '../../src/lib/supabase';
import { theme } from '../../src/lib/theme';
import { useSalonId } from '../../src/lib/useSalonId';

export default function NewCustomerScreen() {
  const salonId = useSalonId();
  const router = useRouter();
  const [name, setName] = useState('');
  const [nameKana, setNameKana] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [allergyInfo, setAllergyInfo] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!salonId || !name.trim()) {
      Alert.alert('お名前を入力してください');
      return;
    }
    setSubmitting(true);
    const { data, error } = await supabase
      .from('customers')
      .insert({
        salon_id: salonId,
        name: name.trim(),
        name_kana: nameKana || null,
        phone: phone || null,
        email: email || null,
        allergy_info: allergyInfo || null,
        notes: notes || null,
      })
      .select()
      .single();
    setSubmitting(false);
    if (error || !data) {
      Alert.alert('登録に失敗しました', error?.message);
      return;
    }
    router.replace(`/customer/${data.id}`);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.label}>お名前 *</Text>
      <TextInput style={styles.field} value={name} onChangeText={setName} placeholder="山田 花子" />

      <Text style={styles.label}>フリガナ</Text>
      <TextInput style={styles.field} value={nameKana} onChangeText={setNameKana} placeholder="ヤマダ ハナコ" />

      <Text style={styles.label}>電話番号</Text>
      <TextInput style={styles.field} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

      <Text style={styles.label}>メールアドレス</Text>
      <TextInput style={styles.field} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />

      <Text style={styles.label}>アレルギー・薬剤に関する注意</Text>
      <TextInput
        style={[styles.field, styles.multiline]}
        multiline
        value={allergyInfo}
        onChangeText={setAllergyInfo}
        placeholder="パーマ液でかぶれた経験あり、など"
      />

      <Text style={styles.label}>メモ</Text>
      <TextInput
        style={[styles.field, styles.multiline]}
        multiline
        value={notes}
        onChangeText={setNotes}
        placeholder="好みや会話メモなど"
      />

      <Pressable style={[styles.submit, submitting && styles.submitDisabled]} onPress={handleSubmit} disabled={submitting}>
        {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>登録する</Text>}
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
  multiline: { minHeight: 70, textAlignVertical: 'top' },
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
