import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('YOUR-PROJECT-ID') &&
    !supabaseAnonKey.includes('YOUR_SUPABASE_ANON_KEY')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

const ALLOWED_RECEIPT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_RECEIPT_BYTES = 3 * 1024 * 1024; // 3 MB

export function validateReceiptFile(file: File): string | null {
  if (!ALLOWED_RECEIPT_TYPES.includes(file.type)) {
    return 'Format foto nota harus JPG, PNG, atau WebP.';
  }
  if (file.size > MAX_RECEIPT_BYTES) {
    return 'Ukuran foto nota maksimal 3 MB.';
  }
  return null;
}

export async function uploadReceiptFile(userId: string, file: File): Promise<string> {
  if (!supabase) {
    throw new Error('Konfigurasi Supabase belum tersedia.');
  }

  const validationError = validateReceiptFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
  const path = `${userId}/${uniqueName}`;

  const { error } = await supabase.storage.from('receipts').upload(path, file, {
    contentType: file.type,
    upsert: false,
  });

  if (error) {
    throw new Error(`Gagal mengunggah foto nota: ${error.message}`);
  }

  return path;
}

export async function getReceiptSignedUrl(path: string): Promise<string | null> {
  if (!supabase || !path) return null;
  const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 3600);
  if (error) {
    throw new Error(`Gagal memuat pratinjau nota: ${error.message}`);
  }
  return data?.signedUrl ?? null;
}

export async function deleteReceiptFile(path: string): Promise<void> {
  if (!supabase || !path) return;
  await supabase.storage.from('receipts').remove([path]);
}
