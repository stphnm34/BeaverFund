import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error('Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env');

/** The one Supabase client. The login session is kept in AsyncStorage. */
export const supabase = createClient(url, key, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// On phones, only refresh the session while the app is open.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/**
 * Calls a fund change listener whenever anything in the fund changes, on any
 * device (see fund_version in the migration). Returns an unsubscribe function.
 */
let channelCount = 0;
export function onFundChange(listener: () => void): () => void {
  const channel = supabase
    .channel(`fund-version-${++channelCount}`)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'fund_version' }, listener)
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

/** The message from a failed Edge Function call, or a generic one. */
export async function functionError(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response })?.context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const body = await ctx.json();
      if (body?.error) return String(body.error);
    } catch {}
  }
  return error instanceof Error ? error.message : 'Something went wrong. Check your connection.';
}
