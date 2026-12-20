import { MailCheck } from 'lucide-react';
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

function passwordStrength(pw: string): { label: string; color: string; pct: number } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { label: 'Weak', color: 'bg-rose-500', pct: 25 };
  if (score <= 3) return { label: 'Good', color: 'bg-amber-400', pct: 60 };
  return { label: 'Strong', color: 'bg-emerald-500', pct: 100 };
}

export function SignupPage() {
  const { signUp, signInWithGoogle } = useAuth();
  const location = useLocation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const strength = passwordStrength(password);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError('Please tell us your name.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Please enter a valid email address.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');

    setLoading(true);
    const res = await signUp(email.trim(), password, name.trim());
    setLoading(false);
    if (res.error) return setError(res.error);
    if (res.needsEmailConfirmation) setSentTo(email.trim());
    // Otherwise a session exists and the guard redirects to onboarding.
  };

  const handleGoogle = async () => {
    setError(null);
    const res = await signInWithGoogle();
    if (res.error) setError(res.error);
  };

  if (sentTo) {
    return (
      <AuthLayout title="Check your inbox ✨" subtitle="One tiny step left.">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300">
            <MailCheck className="h-6 w-6" />
          </span>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            We sent a confirmation link to <strong>{sentTo}</strong>. Tap it to activate your account, then come back
            and log in.
          </p>
          <Link to="/login" className="text-sm font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
            Go to login
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start planning, celebrating, and growing — solo or together."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" state={location.state} className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
            Log in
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
          label="Your name"
          name="name"
          autoComplete="given-name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="What should Sparky call you?"
        />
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
        <div>
          <PasswordField
            label="Password"
            name="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
          />
          {password && (
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className={`h-full ${strength.color} transition-all`} style={{ width: `${strength.pct}%` }} />
              </div>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{strength.label}</span>
            </div>
          )}
        </div>
        <SubmitButton loading={loading}>Create account</SubmitButton>
        <p className="text-center text-[11px] text-slate-400">
          Your personal space is private. Nothing is shared with a partner unless you allow it.
        </p>
      </form>
    </AuthLayout>
  );
}
