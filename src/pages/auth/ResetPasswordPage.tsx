import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../../auth/AuthProvider';
import { AuthLayout, FormAlert, PasswordField, SubmitButton } from './AuthUI';
import { SplashScreen } from './SplashScreen';

export function ResetPasswordPage() {
  const { session, loading: authLoading, updatePassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (authLoading) return <SplashScreen />;

  if (!session) {
    return (
      <AuthLayout title="Link expired" subtitle="This reset link is no longer valid.">
        <FormAlert kind="info">Reset links expire after a short time. Request a fresh one below.</FormAlert>
        <Link
          to="/forgot-password"
          className="mt-4 block text-center text-sm font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          Send a new link
        </Link>
      </AuthLayout>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords don’t match.');
    setLoading(true);
    const res = await updatePassword(password);
    setLoading(false);
    if (res.error) return setError(res.error);
    navigate('/', { replace: true });
  };

  return (
    <AuthLayout title="Choose a new password" subtitle="Make it strong — your future self will thank you.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <FormAlert kind="error">{error}</FormAlert>}
        <PasswordField
          label="New password"
          name="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <PasswordField
          label="Confirm new password"
          name="confirm"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <SubmitButton loading={loading}>Save new password</SubmitButton>
      </form>
    </AuthLayout>
  );
}
