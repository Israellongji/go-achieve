import { Check, HandHeart, Plus, Sparkles, Sun, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getDailyGratitudePrompt, getDailyPrayerPrompt } from '../../content/coupleContent';
import type { PrayerPoint } from '../../types';
import { getTodayStr } from '../../utils/notifications';

interface PrayerReflectionViewProps {
  coupleId: string;
  prayerPoints: PrayerPoint[];
  onAddPrayerPoint: (title: string, notes?: string) => Promise<void>;
  onTogglePrayerAnswered: (id: string, answered: boolean, answeredNote?: string) => Promise<void>;
  onDeletePrayerPoint: (id: string) => Promise<void>;
}

export function PrayerReflectionView({
  coupleId,
  prayerPoints,
  onAddPrayerPoint,
  onTogglePrayerAnswered,
  onDeletePrayerPoint,
}: PrayerReflectionViewProps) {
  const today = getTodayStr();
  const prayerPrompt = useMemo(() => getDailyPrayerPrompt(coupleId, today), [coupleId, today]);
  const gratitudePrompt = useMemo(() => getDailyGratitudePrompt(coupleId, today), [coupleId, today]);

  const [filter, setFilter] = useState<'active' | 'answered'>('active');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const [testimony, setTestimony] = useState('');

  const activePoints = prayerPoints.filter((p) => !p.answered);
  const answeredPoints = prayerPoints.filter((p) => p.answered);
  const shown = filter === 'active' ? activePoints : answeredPoints;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onAddPrayerPoint(title.trim(), notes.trim() || undefined);
    setTitle('');
    setNotes('');
  };

  const handleConfirmAnswer = async (id: string) => {
    await onTogglePrayerAnswered(id, true, testimony.trim() || undefined);
    setAnsweringId(null);
    setTestimony('');
  };

  return (
    <div className="space-y-5">
      {/* Today's joyful prayer & gratitude prompts */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl bg-gradient-to-br from-rose-500 via-pink-500 to-amber-500 p-5 text-white shadow-lg shadow-pink-500/20 space-y-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider">
            <HandHeart className="h-3.5 w-3.5" />
            Today’s Fun Couple Prayer
          </span>
          <p className="font-display text-lg font-bold leading-snug">{prayerPrompt}</p>
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-amber-400 via-orange-400 to-rose-400 p-5 text-white shadow-lg shadow-amber-500/20 space-y-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/25 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider">
            <Sun className="h-3.5 w-3.5" />
            Gratitude Prompt
          </span>
          <p className="font-display text-lg font-bold leading-snug">{gratitudePrompt}</p>
        </div>
      </div>

      {/* Add prayer point */}
      <form
        onSubmit={(e) => void handleAdd(e)}
        className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-3"
      >
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-500" />
          Shared Prayer Points
        </h3>
        <input
          type="text"
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a prayer point for your family, goals, or loved ones…"
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-400"
        />
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            maxLength={1000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Short note or scripture (optional)"
            className="flex-1 min-w-[180px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-4 py-2 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add point
          </button>
        </div>
      </form>

      {/* Filter pills */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setFilter('active')}
          className={`rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
            filter === 'active'
              ? 'bg-indigo-600 text-white'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 ring-1 ring-slate-200 dark:ring-slate-800'
          }`}
        >
          Praying For ({activePoints.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('answered')}
          className={`rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
            filter === 'answered'
              ? 'bg-emerald-600 text-white'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 ring-1 ring-slate-200 dark:ring-slate-800'
          }`}
        >
          Answered Prayers ({answeredPoints.length}) 🙏
        </button>
      </div>

      {/* Prayer points list */}
      {shown.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 p-8 text-center text-xs font-semibold text-slate-400 ring-1 ring-slate-200/70 dark:ring-slate-800">
          {filter === 'active'
            ? 'Add your first shared prayer point above to pray over together!'
            : 'No answered prayers logged yet — celebrate the first one when it arrives! ✨'}
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl bg-white dark:bg-slate-900 p-4 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {p.answered ? '🙏✨ ' : '🙏 '}
                    {p.title}
                  </p>
                  {p.notes && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{p.notes}</p>}
                  {p.answered && p.answeredNote && (
                    <p className="mt-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      Testimony: {p.answeredNote}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void onDeletePrayerPoint(p.id)}
                  aria-label="Delete prayer point"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {!p.answered ? (
                answeringId === p.id ? (
                  <div className="space-y-2 pt-1">
                    <input
                      type="text"
                      maxLength={500}
                      value={testimony}
                      onChange={(e) => setTestimony(e.target.value)}
                      placeholder="How was it answered? (optional testimony)"
                      className="w-full rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 px-3 py-1.5 text-xs text-slate-900 dark:text-white outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleConfirmAnswer(p.id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Celebrate Answered!
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnsweringId(null);
                          setTestimony('');
                        }}
                        className="rounded-xl px-3 py-1.5 text-xs font-bold text-slate-500 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAnsweringId(p.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
                  >
                    <Check className="h-3 w-3" />
                    Mark as Answered
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => void onTogglePrayerAnswered(p.id, false)}
                  className="text-[11px] font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  Move back to Praying For
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
