import { File } from 'expo-file-system';

import { supabase } from './supabase';

const TREATMENT_PHOTOS_BUCKET = 'treatment-photos';

// カメラロール/カメラで取得したローカルURIをSupabase Storageにアップロードし、公開URLを返す。
// バケット `treatment-photos` は事前にSupabase側で作成し、public read を許可しておくこと（README参照）。
export async function uploadTreatmentPhoto(localUri: string, salonId: string): Promise<string> {
  const file = new File(localUri);
  const arrayBuffer = await file.arrayBuffer();
  const extension = file.extension || '.jpg';
  const path = `${salonId}/${Date.now()}-${Math.random().toString(36).slice(2)}${extension}`;

  const { error } = await supabase.storage
    .from(TREATMENT_PHOTOS_BUCKET)
    .upload(path, arrayBuffer, { contentType: `image/${extension.replace('.', '') || 'jpeg'}` });
  if (error) throw error;

  const { data } = supabase.storage.from(TREATMENT_PHOTOS_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
