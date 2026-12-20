import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { TastePreferences } from '../content/tasteQuestions';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { ThemeMode } from '../theme/ThemeProvider';

export interface Profile {
  id: string;
  display_name: string;
  avatar_emoji: string;
  avatar_url: string | null;
  taste_preferences: TastePreferences;
  timezone: string;
  theme: ThemeMode;
  onboarded_at: string | null;
}

interface AuthResult {
  error: string | null;
  /** True when sign-up succeeded but the user must confirm their email first. */
  needsEmailConfirmation?: boolean;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  profileLoading: boolean;
  /** True after the user opened a password-recovery link. */
  isRecovery: boolean;
  signUp: (email: string, password: string, displayName: string) => Promise<AuthResult>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signInWithGoogle: () => Promise<AuthResult>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
  updateProfile: (patch: Partial<Omit<Profile, 'id'>>) => Promise<AuthResult>;
  deleteAccount: () => Promise<AuthResult>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function friendlyError(message: string | undefined): string {
  if (!message) return 'Something went wrong. Please try again.';
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'That email and password don’t match. Try again?';
  if (m.includes('email not confirmed')) return 'Please confirm your email first — check your inbox for the link.';
  if (m.includes('user already registered')) return 'An account with this email already exists. Try logging in.';
  if (m.includes('password should be')) return 'Password must be at least 8 characters.';
  if (m.includes('rate limit')) return 'Too many attempts. Please wait a minute and try again.';
  if (m.includes('failed to fetch')) return 'Can’t reach the server. Check your connection.';
  return message;
}

const NOT_CONFIGURED = 'The app isn’t connected to its backend yet (missing Supabase settings).';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [profileLoading, setProfileLoading] = useState(false);
  const [isRecovery, setIsRecovery] = useState(false);
  const profileReqRef = useRef(0);
  const loadedUserIdRef = useRef<string | null>(null);

  const loadProfile = useCallback(async (userId: string | undefined) => {
    const reqId = ++profileReqRef.current;
    if (!userId) {
      loadedUserIdRef.current = null;
      setProfile(null);
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    try {
      const { data } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_emoji, avatar_url, taste_preferences, timezone, theme, onboarded_at')
        .eq('id', userId)
        .maybeSingle();
      if (reqId === profileReqRef.current) {
        loadedUserIdRef.current = userId;
        setProfile((data as Profile | null) ?? null);
      }
    } finally {
      if (reqId === profileReqRef.current) {
        setProfileLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      await loadProfile(data.session?.user.id);
      if (active) setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'PASSWORD_RECOVERY') setIsRecovery(true);
      if (event === 'SIGNED_OUT') setIsRecovery(false);

      const nextUserId = next?.user.id;
      if (!nextUserId) {
        profileReqRef.current++;
        loadedUserIdRef.current = null;
        setProfile(null);
        setProfileLoading(false);
        return;
      }

      if (nextUserId !== loadedUserIdRef.current || event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        setProfileLoading(true);
      }

      // Defer DB calls out of the auth callback (recommended by supabase-js)
      setTimeout(() => {
        void loadProfile(nextUserId);
      }, 0);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signUp = useCallback<AuthContextValue['signUp']>(async (email, password, displayName) => {
    if (!isSupabaseConfigured) return { error: NOT_CONFIGURED };
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: displayName,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        emailRedirectTo: `${window.location.origin}/`,
      },
    });
    if (error) return { error: friendlyError(error.message) };
    return { error: null, needsEmailConfirmation: !data.session };
  }, []);

  const signIn = useCallback<AuthContextValue['signIn']>(async (email, password) => {
    if (!isSupabaseConfigured) return { error: NOT_CONFIGURED };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? friendlyError(error.message) : null };
  }, []);

  const signInWithGoogle = useCallback<AuthContextValue['signInWithGoogle']>(async () => {
    if (!isSupabaseConfigured) return { error: NOT_CONFIGURED };
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/` },
    });
    return { error: error ? friendlyError(error.message) : null };
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    profileReqRef.current++;
    loadedUserIdRef.current = null;
    setProfile(null);
    setProfileLoading(false);
  }, []);

  const sendPasswordReset = useCallback<AuthContextValue['sendPasswordReset']>(async (email) => {
    if (!isSupabaseConfigured) return { error: NOT_CONFIGURED };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return { error: error ? friendlyError(error.message) : null };
  }, []);

  const updatePassword = useCallback<AuthContextValue['updatePassword']>(async (password) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (!error) setIsRecovery(false);
    return { error: error ? friendlyError(error.message) : null };
  }, []);

  const updateProfile = useCallback<AuthContextValue['updateProfile']>(
    async (patch) => {
      const userId = session?.user.id;
      if (!userId) return { error: 'Not signed in.' };
      const { data, error } = await supabase
        .from('profiles')
        .upsert({ id: userId, ...patch })
        .select('id, display_name, avatar_emoji, avatar_url, taste_preferences, timezone, theme, onboarded_at')
        .single();
      if (error) return { error: friendlyError(error.message) };
      loadedUserIdRef.current = userId;
      setProfile(data as Profile);
      return { error: null };
    },
    [session?.user.id]
  );

  const deleteAccount = useCallback<AuthContextValue['deleteAccount']>(async () => {
    if (!isSupabaseConfigured) return { error: NOT_CONFIGURED };
    const { error } = await supabase.rpc('delete_my_account');
    if (error) return { error: friendlyError(error.message) };
    profileReqRef.current++;
    loadedUserIdRef.current = null;
    setProfile(null);
    setProfileLoading(false);
    await supabase.auth.signOut();
    return { error: null };
  }, []);

  const refreshProfile = useCallback(() => loadProfile(session?.user.id), [loadProfile, session?.user.id]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      profileLoading,
      isRecovery,
      signUp,
      signIn,
      signInWithGoogle,
      signOut,
      sendPasswordReset,
      updatePassword,
      updateProfile,
      deleteAccount,
      refreshProfile,
    }),
    [
      session,
      profile,
      loading,
      profileLoading,
      isRecovery,
      signUp,
      signIn,
      signInWithGoogle,
      signOut,
      sendPasswordReset,
      updatePassword,
      updateProfile,
      deleteAccount,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
