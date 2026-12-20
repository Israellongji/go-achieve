import { Heart, Loader2, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { acceptCoupleInvite, previewCoupleInvite } from '../data/coupleApi';
import { UserAvatar } from '../components/UserAvatar';
import { AuthLayout, FormAlert } from './auth/AuthUI';

export function JoinCouplePage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const normalized = code.trim().toUpperCase();

  const [loading, setLoading] = useState(true);
  const [inviter, setInviter] = useState<{ name: string; avatar: string; avatarUrl?: string; expiresAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    let active = true;
    void previewCoupleInvite(normalized).then(({ inviter: found, error: err }) => {
      if (!active) return;
      if (err) setError(err);
      else setInviter(found);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [normalized]);

  const handleAccept = async () => {
    setError(null);
    setAccepting(true);
    const { coupleId, error: err } = await acceptCoupleInvite(normalized);
    setAccepting(false);
    if (err || !coupleId) {
      setError(err || 'Could not connect with this invite.');
      return;
    }
    navigate('/?tab=us', { replace: true });
  };

  return (
    <AuthLayout
      title={inviter ? `Join ${inviter.name}?` : 'Couple Invite'}
      subtitle={inviter ? 'Connect your Spark & Grow accounts together.' : `Code: ${normalized || '—'}`}
      footer={
        <Link to="/?tab=us" className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
          Go to Us space
        </Link>
      }
    >
      {loading ? (
        <div className="flex flex-col items-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-pink-500" />
          <p className="mt-2 text-xs font-semibold text-slate-500">Checking invite code…</p>
        </div>
      ) : !inviter ? (
        <div className="space-y-4">
          <FormAlert kind="error">
            {error || 'This invite link is invalid, expired, or already used. Ask your spouse for a fresh code!'}
          </FormAlert>
          <Link
            to="/?tab=us"
            className="flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-500 transition"
          >
            Open Us space
          </Link>
        </div>
      ) : (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex justify-center">
            <UserAvatar
              url={inviter.avatarUrl}
              emoji={inviter.avatar}
              name={inviter.name}
              className="h-20 w-20 rounded-full bg-pink-100 dark:bg-pink-950/60 ring-4 ring-pink-200 dark:ring-pink-900 shadow-md"
              emojiClassName="text-4xl"
            />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            <strong>{inviter.name}</strong> invited you to connect on Spark &amp; Grow and build your shared couple
            space.
          </p>
          <div className="flex items-start gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-3 text-left text-xs text-emerald-800 dark:text-emerald-200 ring-1 ring-emerald-200/70 dark:ring-emerald-900/60">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <span>Your personal tasks, goals, activities, and wins stay private unless you choose to share them.</span>
          </div>
          {error && <FormAlert kind="error">{error}</FormAlert>}
          <button
            type="button"
            disabled={accepting}
            onClick={() => void handleAccept()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-fuchsia-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-pink-500/20 hover:from-rose-400 hover:to-fuchsia-500 disabled:opacity-60 transition cursor-pointer"
          >
            {accepting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Heart className="h-4 w-4 fill-white" />}
            Accept &amp; Connect
          </button>
        </div>
      )}
    </AuthLayout>
  );
}
