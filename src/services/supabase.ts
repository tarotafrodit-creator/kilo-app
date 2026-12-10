import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppState } from '../types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

export const NATIVE_OAUTH_REDIRECT = 'com.kilo.tracker://auth/callback';

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

export async function fetchUserAppState(
  userId: string
): Promise<{ state: AppState | null; error?: string }> {
  if (!supabase) return { state: null };
  const { data, error } = await supabase
    .from('user_app_data')
    .select('state')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('Supabase fetch error:', error.message);
    return { state: null, error: error.message };
  }
  return { state: (data?.state as AppState) || null };
}

export async function upsertUserAppState(
  userId: string,
  state: AppState
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured' };
  const { error } = await supabase.from('user_app_data').upsert(
    {
      user_id: userId,
      state,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  if (error) {
    console.error('Supabase upsert error:', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function deleteUserAccountAndData(
  userId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: true };
  // First delete app data row
  await supabase.from('user_app_data').delete().eq('user_id', userId);

  // Then call RPC to permanently delete auth.users row (if installed in Supabase)
  const { error: rpcErr } = await supabase.rpc('delete_own_account');
  await supabase.auth.signOut();

  if (rpcErr) {
    console.warn('delete_own_account RPC warning:', rpcErr.message);
    return { ok: true };
  }
  return { ok: true };
}
