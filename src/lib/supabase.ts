import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const apiKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined);

/** True when the Supabase env vars are present. The UI shows a setup hint otherwise. */
export const isSupabaseConfigured = Boolean(url && apiKey);

/** Google sign-in is only shown when explicitly enabled (requires OAuth setup in Supabase). */
export const isGoogleAuthEnabled = import.meta.env.VITE_ENABLE_GOOGLE_AUTH === 'true';

export const supabase = createClient(
  url || 'https://placeholder.supabase.co',
  apiKey || 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  }
);
