import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/AuthProvider';
import { AuthLayout, FormAlert, SubmitButton, TextField } from './AuthUI';

export function ForgotPasswordPage() {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await sendPasswordReset(email.trim());
    setLoading(false);
    if (res.error) setError(res.error);
    else setSent(true);
  };

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="No worries — it happens to the best of us."
      footer={
        <Link to="/login" className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
          Back to login
        </Link>
      }
    >
      {sent ? (
        <FormAlert kind="success">
          If an account exists for <strong>{email}</strong>, a reset link is on its way. Check your inbox (and spam).
        </FormAlert>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <FormAlert kind="error">{error}</FormAlert>}
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <SubmitButton loading={loading}>Send reset link</SubmitButton>
        </form>
      )}
    </AuthLayout>
  );
}
