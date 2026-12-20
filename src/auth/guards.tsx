import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { isSupabaseConfigured } from '../lib/supabase';
import { SplashScreen } from '../pages/auth/SplashScreen';
import { useAuth } from './AuthProvider';

/** Only signed-in (and onboarded) users get through. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, profile, loading, profileLoading } = useAuth();
  const location = useLocation();

  if (!isSupabaseConfigured) return <Navigate to="/welcome" replace />;
  if (loading || profileLoading) return <SplashScreen />;
  if (!session) return <Navigate to="/welcome" replace state={{ from: location.pathname + location.search }} />;

  const needsOnboarding = !profile?.onboarded_at;
  if (needsOnboarding && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace state={{ from: location.pathname + location.search }} />;
  }
  if (!needsOnboarding && location.pathname === '/onboarding') {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from && from !== '/onboarding' ? from : '/'} replace />;
  }
  return <>{children}</>;
}

/** Auth screens: bounce signed-in users to the app. */
export function PublicOnly({ children }: { children: ReactNode }) {
  const { session, loading, isRecovery } = useAuth();
  const location = useLocation();
  if (loading) return <SplashScreen />;
  if (session && !isRecovery) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from || '/'} replace />;
  }
  return <>{children}</>;
}
