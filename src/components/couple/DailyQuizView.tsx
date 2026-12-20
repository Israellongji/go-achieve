import { motion } from 'framer-motion';
import { Check, Clock, HelpCircle, Loader2, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { QUIZ_CATEGORY_META, getDailyQuizQuestions } from '../../content/coupleContent';
import type { DailyQuizSubmission, PartnerProfile } from '../../types';
import { getTodayStr } from '../../utils/notifications';

interface DailyQuizViewProps {
  coupleId: string;
  currentUserId: string | null;
  partner: PartnerProfile;
  quizSubmissions: DailyQuizSubmission[];
  partnerSubmittedToday: boolean;
  onSubmitQuiz: (quizDate: string, answers: Record<string, number>) => Promise<{ error: string | null }>;
}

export function DailyQuizView({
  coupleId,
  currentUserId,
  partner,
  quizSubmissions,
  partnerSubmittedToday,
  onSubmitQuiz,
}: DailyQuizViewProps) {
  const today = getTodayStr();
  const questions = useMemo(() => getDailyQuizQuestions(coupleId, today), [coupleId, today]);
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);

  const mySub = quizSubmissions.find((q) => q.quizDate === today && q.userId === currentUserId);
  const partnerSub = quizSubmissions.find((q) => q.quizDate === today && q.userId !== currentUserId);

  const answeredCount = questions.filter((q) => picks[q.id] !== undefined).length;
  const matchCount =
    mySub && partnerSub
      ? questions.filter((q) => mySub.answers[q.id] !== undefined && mySub.answers[q.id] === partnerSub.answers[q.id]).length
      : 0;

  const handleSubmit = async () => {
    if (answeredCount < questions.length) return;
    setSubmitting(true);
    await onSubmitQuiz(today, picks);
    setSubmitting(false);
  };

  // Recent completed quiz history (excluding today)
  const pastHistory = useMemo(() => {
    const byDate = new Map<string, DailyQuizSubmission[]>();
    for (const q of quizSubmissions) {
      if (q.quizDate === today) continue;
      const arr = byDate.get(q.quizDate) ?? [];
      arr.push(q);
      byDate.set(q.quizDate, arr);
    }
    return Array.from(byDate.entries())
      .filter(([, arr]) => arr.length >= 2)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 7)
      .map(([date, arr]) => {
        const qs = getDailyQuizQuestions(coupleId, date);
        const matches = qs.filter((q) => arr[0].answers[q.id] === arr[1].answers[q.id]).length;
        return { date, matches, total: qs.length };
      });
  }, [quizSubmissions, coupleId, today]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-300">
            <HelpCircle className="h-6 w-6" />
          </span>
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Daily Couple Quiz
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              5 fresh questions every day — same questions for both of you!
            </p>
          </div>
        </div>

        {!mySub && partnerSubmittedToday && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 dark:bg-amber-950/60 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-200">
            <Sparkles className="h-3.5 w-3.5" />
            {partner.displayName.split(' ')[0]} already answered!
          </span>
        )}
      </div>

      {/* Both submitted -> Reveal match score */}
      {mySub && partnerSub ? (
        <div className="space-y-4">
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="rounded-3xl bg-gradient-to-br from-emerald-500 via-teal-500 to-indigo-600 p-6 text-center text-white shadow-xl shadow-teal-500/20"
          >
            <p className="text-xs font-extrabold uppercase tracking-widest text-emerald-100">Today’s Match Score</p>
            <p className="mt-1 font-display text-4xl font-bold">
              {matchCount} / {questions.length} Matches!
            </p>
            <p className="mt-1 text-sm text-emerald-50/90">
              {matchCount === questions.length
                ? 'Total mind-readers today! Treat yourselves! 🎉'
                : matchCount >= 3
                  ? 'So in sync! Love seeing how well you match. 💞'
                  : 'Different picks make great conversation starters tonight! 😄'}
            </p>
          </motion.div>

          <div className="space-y-3">
            {questions.map((q, idx) => {
              const myPick = mySub.answers[q.id];
              const pPick = partnerSub.answers[q.id];
              const matched = myPick === pPick;
              const cat = QUIZ_CATEGORY_META[q.category];
              return (
                <div
                  key={q.id}
                  className={`rounded-2xl bg-white dark:bg-slate-900 p-4 ring-1 ${
                    matched
                      ? 'ring-emerald-300 dark:ring-emerald-800'
                      : 'ring-slate-200/70 dark:ring-slate-800'
                  } space-y-2.5`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {idx + 1}. {q.prompt}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        matched
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {matched ? 'Match! ✨' : `${cat.emoji} ${cat.label}`}
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/40 px-3 py-2 text-xs">
                      <span className="font-bold text-indigo-600 dark:text-indigo-300">You: </span>
                      <span className="text-slate-800 dark:text-slate-100">{q.options[myPick] ?? '—'}</span>
                    </div>
                    <div className="rounded-xl bg-pink-50 dark:bg-pink-950/40 px-3 py-2 text-xs">
                      <span className="font-bold text-pink-600 dark:text-pink-300">
                        {partner.avatarEmoji} {partner.displayName.split(' ')[0]}:{' '}
                      </span>
                      <span className="text-slate-800 dark:text-slate-100">{q.options[pPick] ?? '—'}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : mySub ? (
        /* Waiting for partner */
        <div className="space-y-4">
          <div className="flex flex-col items-center rounded-3xl bg-amber-50 dark:bg-amber-950/30 p-6 text-center ring-1 ring-amber-200/70 dark:ring-amber-900/60">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-200/70 dark:bg-amber-900/50 text-amber-700 dark:text-amber-200">
              <Clock className="h-6 w-6" />
            </span>
            <h4 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-white">
              Locked in! Waiting for {partner.displayName} {partner.avatarEmoji}
            </h4>
            <p className="mt-1 max-w-sm text-xs text-slate-600 dark:text-slate-300">
              The instant {partner.displayName.split(' ')[0]} answers today’s quiz, both answers and your match score
              will appear right here live!
            </p>
          </div>
          <div className="space-y-2">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white dark:bg-slate-900 px-4 py-3 text-xs ring-1 ring-slate-200/70 dark:ring-slate-800"
              >
                <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                  {idx + 1}. {q.prompt}
                </span>
                <span className="shrink-0 rounded-full bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-0.5 font-bold text-indigo-700 dark:text-indigo-300">
                  {q.options[mySub.answers[q.id]]}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Taking today's quiz */
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-pink-500 transition-all"
                style={{ width: `${Math.round((answeredCount / questions.length) * 100)}%` }}
              />
            </div>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              {answeredCount}/{questions.length}
            </span>
          </div>

          {questions.map((q, idx) => {
            const cat = QUIZ_CATEGORY_META[q.category];
            return (
              <div
                key={q.id}
                className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-violet-50 dark:bg-violet-950/50 px-2.5 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-300">
                    {cat.emoji} {cat.label}
                  </span>
                  <span className="text-[11px] font-bold text-slate-400">Q{idx + 1}</span>
                </div>
                <p className="font-display text-base font-bold text-slate-900 dark:text-white">{q.prompt}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const selected = picks[q.id] === optIdx;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setPicks((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition cursor-pointer ring-1 ${
                          selected
                            ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white ring-indigo-500 shadow-sm'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 ring-slate-200 dark:ring-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        <span>{opt}</span>
                        {selected && <Check className="h-4 w-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <button
            type="button"
            disabled={answeredCount < questions.length || submitting}
            onClick={() => void handleSubmit()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-500/25 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-50 transition cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit My Answers &amp; Reveal ✨
          </button>
        </div>
      )}

      {/* Past quiz scores */}
      {pastHistory.length > 0 && (
        <div className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-2.5">
          <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">Recent Quiz History</h4>
          <div className="flex flex-wrap gap-2">
            {pastHistory.map((h) => (
              <span
                key={h.date}
                className="rounded-xl bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 ring-1 ring-slate-200/70 dark:ring-slate-700"
              >
                {h.date}: {h.matches}/{h.total} ✨
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
