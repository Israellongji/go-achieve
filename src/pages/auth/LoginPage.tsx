import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../../auth/AuthProvider';
import { isGoogleAuthEnabled } from '../../lib/supabase';
import {
  AuthLayout,
  FormAlert,
  GoogleButton,
  OrDivider,
  PasswordField,
  SubmitButton,
  TextField,
} from './AuthUI';

export function LoginPage() {
  const { signIn, signInWithGoogle } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await signIn(email.trim(), password);
    setLoading(false);
    if (res.error) setError(res.error);
    // On success the PublicOnly guard redirects automatically.
  };

  const handleGoogle = async () => {
    setError(null);
    const res = await signInWithGoogle();
    if (res.error) setError(res.error);
  };

  return (
    <AuthLayout
      title="Welcome back!"
      subtitle="Sparky missed you. Let’s pick up where you left off."
      footer={
        <>
          New here?{' '}
          <Link to="/signup" state={location.state} className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      {isGoogleAuthEnabled && (
        <>
          <GoogleButton onClick={handleGoogle} />
          <OrDivider />
        </>
      )}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && <FormAlert kind="error">{error}</FormAlert>}
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
            Forgot password?
          </Link>
        </div>
        <SubmitButton loading={loading}>Log in</SubmitButton>
      </form>
    </AuthLayout>
  );
}
