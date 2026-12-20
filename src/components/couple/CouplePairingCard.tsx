import { motion } from 'framer-motion';
import { Check, Copy, Heart, Link2, Loader2, RefreshCw, Share2, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { CoupleInvite } from '../../types';

interface CouplePairingCardProps {
  pendingInvite: CoupleInvite | null;
  onGenerateInvite: () => Promise<{ error: string | null }>;
  onCancelInvite: () => Promise<void>;
  onAcceptCode: (code: string) => Promise<{ error: string | null }>;
}

export function CouplePairingCard({
  pendingInvite,
  onGenerateInvite,
  onCancelInvite,
  onAcceptCode,
}: CouplePairingCardProps) {
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const inviteLink = pendingInvite ? `${window.location.origin}/join/${pendingInvite.code}` : '';

  const copyText = async (value: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleShare = async () => {
    if (!pendingInvite || !navigator.share) return;
    try {
      await navigator.share({
        title: 'Join me on Spark & Grow!',
        text: `Connect with me on Spark & Grow using code ${pendingInvite.code}`,
        url: inviteLink,
      });
    } catch {
      // user dismissed share sheet
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    await onGenerateInvite();
    setGenerating(false);
  };

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length !== 6) {
      setJoinError('Enter the 6-character invite code your spouse shared.');
      return;
    }
    setJoinError(null);
    setConnecting(true);
    const res = await onAcceptCode(cleaned);
    setConnecting(false);
    if (res.error) setJoinError(res.error);
  };

  const expiryLabel = pendingInvite
    ? new Date(pendingInvite.expiresAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    : '';

  return (
    <div className="space-y-5">
      {/* Warm intro banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-rose-500 via-pink-500 to-fuchsia-600 p-6 text-white shadow-xl shadow-pink-500/20">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
        <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 ring-2 ring-white/30">
            <Heart className="h-7 w-7 fill-white" />
          </div>
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold">
              Better Together — Connect with Your Spouse
            </h2>
            <p className="mt-1 text-sm text-pink-50/90">
              Share goals, celebrate team wins, cheer each other on, and choose exactly which parts of your personal
              space to share.
            </p>
          </div>
        </div>
      </div>

      {/* Two side-by-side cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Card 1: Generate invite */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-4"
        >
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Invite your spouse
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Generate a one-time 6-character code or link to send them.
            </p>
          </div>

          {!pendingInvite ? (
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleGenerate()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-pink-500/20 hover:from-rose-400 hover:to-pink-500 disabled:opacity-60 transition cursor-pointer"
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Heart className="h-4 w-4" />}
              Create invite code
            </button>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl bg-pink-50 dark:bg-pink-950/30 p-4 text-center ring-1 ring-pink-200/70 dark:ring-pink-900/60">
                <p className="text-[11px] font-bold uppercase tracking-wider text-pink-600 dark:text-pink-300">
                  Your invite code
                </p>
                <p className="mt-1 font-display text-3xl font-bold tracking-[0.25em] text-slate-900 dark:text-white">
                  {pendingInvite.code}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Expires {expiryLabel} · waiting for your spouse to join
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void copyText(pendingInvite.code, 'code')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {copied === 'code' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied === 'code' ? 'Copied!' : 'Copy code'}
                </button>
                <button
                  type="button"
                  onClick={() => void copyText(inviteLink, 'link')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-500 cursor-pointer"
                >
                  {copied === 'link' ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                  {copied === 'link' ? 'Link copied!' : 'Copy link'}
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
                  <button
                    type="button"
                    onClick={() => void handleShare()}
                    className="inline-flex items-center gap-1 text-xs font-bold text-pink-600 dark:text-pink-400 hover:underline cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => void handleGenerate()}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    New code
                  </button>
                  <button
                    type="button"
                    onClick={() => void onCancelInvite()}
                    className="inline-flex items-center gap-1 text-xs font-bold text-rose-500 hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </motion.div>

        {/* Card 2: Enter spouse code */}
        <motion.form
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          onSubmit={handleAccept}
          className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-3">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Have a code from your spouse?
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Enter their 6-character code below to link your accounts.
              </p>
            </div>

            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase().slice(0, 6))}
              placeholder="ABC234"
              aria-label="Partner invite code"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-center font-display text-xl font-bold tracking-[0.25em] uppercase text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400"
            />
            {joinError && (
              <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {joinError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={connecting || codeInput.trim().length < 6}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 transition cursor-pointer"
          >
            {connecting && <Loader2 className="h-4 w-4 animate-spin" />}
            Connect 💞
          </button>
        </motion.form>
      </div>

      {/* Privacy reassurance */}
      <div className="flex items-start gap-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 p-4 ring-1 ring-emerald-200/70 dark:ring-emerald-900/60">
        <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
        <p className="text-xs text-emerald-900/90 dark:text-emerald-200/90">
          <strong>Your personal space stays private by default.</strong> After connecting, neither of you can see the
          other’s personal activities, tasks, goals, or achievements unless you explicitly toggle them on — and you can
          turn any section off anytime.
        </p>
      </div>
    </div>
  );
}
