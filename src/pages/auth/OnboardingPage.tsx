import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Camera, Check, Heart, Loader2, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '../../auth/AuthProvider';
import { UserAvatar } from '../../components/UserAvatar';
import {
  TASTE_QUESTIONS,
  getTasteSelections,
  toggleTasteSelection,
} from '../../content/tasteQuestions';
import type { TastePreferences } from '../../content/tasteQuestions';
import { uploadAvatarImage } from '../../lib/avatarUpload';
import { ThemeSwitcher } from '../../theme/ThemeSwitcher';
import { AuthLayout, FormAlert, TextField } from './AuthUI';

const AVATARS = ['🌟', '🌻', '🦋', '🚀', '🌈', '🦁', '🌸', '⚡', '🍀', '🎯', '🐼', '🔥'];

function listTimezones(current: string): string[] {
  try {
    const all = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone');
    if (all && all.length) return all.includes(current) ? all : [current, ...all];
  } catch {
    // ignore
  }
  return [current];
}

export function OnboardingPage() {
  const { profile, user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fileRef = useRef<HTMLInputElement>(null);

  const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Profile & Picture
  const [name, setName] = useState(
    profile?.display_name && profile.display_name !== 'Friend'
      ? profile.display_name
      : (user?.user_metadata?.display_name as string | undefined) ||
          (user?.user_metadata?.full_name as string | undefined) ||
          ''
  );
  const [avatarEmoji, setAvatarEmoji] = useState(profile?.avatar_emoji || '🌟');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile?.avatar_url ?? null);
  const [uploading, setUploading] = useState(false);
  const [timezone, setTimezone] = useState(profile?.timezone || detectedTz);

  // Step 2: Taste & Vibe answers (multi-select per question)
  const [tastes, setTastes] = useState<TastePreferences>(profile?.taste_preferences || {});

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const timezones = useMemo(() => listTimezones(timezone), [timezone]);

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;
    setError(null);
    setUploading(true);
    const { url, error: upErr } = await uploadAvatarImage(user.id, file);
    setUploading(false);
    e.target.value = '';
    if (upErr || !url) {
      setError(upErr || 'Could not upload photo.');
      return;
    }
    setAvatarUrl(url);
  };

  const handleNextFromStep1 = () => {
    if (!name.trim()) {
      setError('Please tell us your name first.');
      return;
    }
    setError(null);
    setStep(2);
  };

  const handleFinish = async () => {
    setError(null);
    setSaving(true);
    const res = await updateProfile({
      display_name: name.trim() || 'Friend',
      avatar_emoji: avatarEmoji,
      avatar_url: avatarUrl,
      timezone,
      taste_preferences: tastes,
      onboarded_at: new Date().toISOString(),
    });
    setSaving(false);
    if (res.error) return setError(res.error);
    const from = (location.state as { from?: string } | null)?.from;
    navigate(from && from !== '/onboarding' ? from : '/', { replace: true });
  };

  const answeredCount = TASTE_QUESTIONS.filter((q) => getTasteSelections(tastes, q.id).length > 0).length;
  const totalSelectedTags = TASTE_QUESTIONS.reduce(
    (sum, q) => sum + getTasteSelections(tastes, q.id).length,
    0
  );

  return (
    <AuthLayout
      title={
        step === 1
          ? 'Welcome — add your look!'
          : step === 2
            ? 'Tell us your vibe'
            : 'You’re all set! ✨'
      }
      subtitle={
        step === 1
          ? 'Step 1 of 3 · Add a profile photo & basics.'
          : step === 2
            ? 'Step 2 of 3 · Used for recommendations & spouse quizzes.'
            : 'Step 3 of 3 · Ready to start growing.'
      }
    >
      {/* Progress bar */}
      <div className="mb-5 flex gap-1.5">
        {[1, 2, 3].map((s) => (
          <div
            key={s}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              s <= step ? 'bg-gradient-to-r from-indigo-600 to-fuchsia-600' : 'bg-slate-200 dark:bg-slate-800'
            }`}
          />
        ))}
      </div>

      {error && (
        <div className="mb-4">
          <FormAlert kind="error">{error}</FormAlert>
        </div>
      )}

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            className="space-y-4"
          >
            {/* Profile Photo Upload */}
            <div className="flex flex-col items-center gap-2.5">
              <div className="relative">
                <UserAvatar
                  url={avatarUrl}
                  emoji={avatarEmoji}
                  name={name || 'You'}
                  className="h-24 w-24 rounded-full bg-violet-100 dark:bg-violet-950/60 ring-4 ring-violet-200 dark:ring-violet-900 shadow-md"
                  emojiClassName="text-4xl"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  aria-label="Upload profile picture"
                  className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600 text-white shadow-md ring-2 ring-white dark:ring-slate-900 hover:bg-indigo-500 cursor-pointer"
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl(null)}
                    aria-label="Remove profile picture"
                    className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white shadow cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handlePhotoPick(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                {uploading ? 'Uploading photo…' : avatarUrl ? 'Change profile photo' : 'Upload a profile photo (optional)'}
              </button>
            </div>

            <TextField
              label="Your name"
              name="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="What should Sparky call you?"
            />

            <div>
              <span className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Fallback avatar emoji
              </span>
              <div className="grid grid-cols-6 gap-1.5">
                {AVATARS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setAvatarEmoji(a)}
                    aria-pressed={avatarEmoji === a}
                    className={`flex h-9 items-center justify-center rounded-xl text-lg transition cursor-pointer ${
                      avatarEmoji === a
                        ? 'bg-violet-100 dark:bg-violet-950/70 ring-2 ring-violet-500 scale-105'
                        : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="timezone" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Time zone
              </label>
              <select
                id="timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400"
              >
                {timezones.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300">Appearance</span>
              <ThemeSwitcher />
            </div>

            <button
              type="button"
              onClick={handleNextFromStep1}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 cursor-pointer"
            >
              Next: Quick Taste Questions
              <ArrowRight className="h-4 w-4" />
            </button>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            className="space-y-4"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pick one or more for each question (select all that apply) — {answeredCount}/{TASTE_QUESTIONS.length}{' '}
              questions answered.
            </p>

            <div className="max-h-[420px] space-y-4 overflow-y-auto pr-1">
              {TASTE_QUESTIONS.map((q) => {
                const selectedValues = getTasteSelections(tastes, q.id);
                return (
                <div key={q.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white">{q.title}</p>
                    {selectedValues.length > 0 && (
                      <span className="shrink-0 rounded-full bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
                        {selectedValues.length} selected
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {q.options.map((opt) => {
                      const active = selectedValues.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setTastes((prev) => toggleTasteSelection(prev, q.id, opt.value))}
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer ring-1 ${
                            active
                              ? 'bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white ring-indigo-500 shadow-sm'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 ring-slate-200 dark:ring-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          <span>{opt.emoji}</span>
                          <span>{opt.label}</span>
                          {active && <Check className="h-3 w-3" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-bold text-white shadow-md cursor-pointer"
              >
                {answeredCount > 0 ? 'Continue' : 'Skip for now'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            className="space-y-4 text-center"
          >
            <div className="flex flex-col items-center gap-2">
              <UserAvatar
                url={avatarUrl}
                emoji={avatarEmoji}
                name={name}
                className="h-20 w-20 rounded-full bg-violet-100 dark:bg-violet-950/60 ring-4 ring-pink-200 dark:ring-pink-900 shadow-lg"
                emojiClassName="text-4xl"
              />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Ready, {name.trim() || 'Friend'}!
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {totalSelectedTags > 0
                  ? `We saved ${totalSelectedTags} taste pick${totalSelectedTags === 1 ? '' : 's'} across ${answeredCount} question${answeredCount === 1 ? '' : 's'} to personalize your tips and spouse quizzes.`
                  : 'You can add your taste picks or photo anytime in Settings.'}
              </p>
            </div>

            {totalSelectedTags > 0 && (
              <div className="flex flex-wrap justify-center gap-1.5">
                {TASTE_QUESTIONS.flatMap((q) =>
                  getTasteSelections(tastes, q.id).map((val) => (
                    <span
                      key={`${q.id}:${val}`}
                      className="rounded-full bg-violet-50 dark:bg-violet-950/50 px-2.5 py-1 text-[11px] font-bold text-violet-700 dark:text-violet-300 ring-1 ring-violet-200 dark:ring-violet-800"
                    >
                      {val}
                    </span>
                  ))
                )}
              </div>
            )}

            <div className="flex gap-2.5 rounded-2xl bg-pink-50 dark:bg-pink-950/30 p-3.5 text-left ring-1 ring-pink-200/70 dark:ring-pink-900/60">
              <Heart className="h-5 w-5 shrink-0 text-pink-500" />
              <p className="text-xs text-pink-800 dark:text-pink-200">
                Open <strong>Us</strong> anytime to invite your spouse for daily quizzes, Ask Each Other with instant
                reveal, topics, weekly planner, prayer &amp; love notes.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleFinish()}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-violet-500/25 disabled:opacity-60 cursor-pointer"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                Start My Journey!
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthLayout>
  );
}
