import { AnimatePresence, motion } from 'framer-motion';
import { Award, Plus, Sparkles, Star, Trash2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { CATEGORY_META } from '../constants';
import type { AchievementEntry, AchievementSize, Category } from '../types';

interface AchievementsViewProps {
  achievements: AchievementEntry[];
  onAddAchievement: (input: {
    title: string;
    description: string;
    size: AchievementSize;
    category: Category;
    icon: string;
  }) => void;
  onDeleteAchievement: (id: string) => void;
}

const WIN_EMOJIS = ['🌟', '🏆', '🎉', '💪', '🚀', '🎨', '💖', '🔥'];

export function AchievementsView({
  achievements,
  onAddAchievement,
  onDeleteAchievement,
}: AchievementsViewProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [size, setSize] = useState<'small' | 'big'>('small');
  const [category, setCategory] = useState<Category>('personal');
  const [icon, setIcon] = useState('🌟');

  const smallCount = achievements.filter((a) => a.size === 'small').length;
  const bigCount = achievements.filter((a) => a.size === 'big').length;
  const badgeCount = achievements.filter((a) => a.size === 'badge').length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddAchievement({
      title: title.trim(),
      description: description.trim() || 'Recorded a proud moment in my journey!',
      size,
      category,
      icon,
    });
    setTitle('');
    setDescription('');
  };

  return (
    <div className="space-y-6">
      {/* Stats Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-3xl bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30 p-4 ring-1 ring-amber-200/70 dark:ring-amber-900/50">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-300 text-xs font-bold">
            <Sparkles className="h-4 w-4" />
            Small Wins
          </div>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {smallCount}
          </p>
        </div>
        <div className="rounded-3xl bg-gradient-to-br from-pink-50 to-rose-50 dark:from-pink-950/40 dark:to-rose-950/30 p-4 ring-1 ring-pink-200/70 dark:ring-pink-900/50">
          <div className="flex items-center gap-2 text-pink-600 dark:text-pink-300 text-xs font-bold">
            <Trophy className="h-4 w-4" />
            Big Wins
          </div>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {bigCount}
          </p>
        </div>
        <div className="rounded-3xl bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-violet-950/40 dark:to-indigo-950/30 p-4 ring-1 ring-violet-200/70 dark:ring-violet-900/50">
          <div className="flex items-center gap-2 text-violet-600 dark:text-violet-300 text-xs font-bold">
            <Award className="h-4 w-4" />
            Badges
          </div>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {badgeCount}
          </p>
        </div>
      </div>

      {/* Log a Small or Big Win */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-3"
      >
        <div className="flex items-center gap-2">
          <Star className="h-5 w-5 text-amber-500" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Record a Small or Big Achievement
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSize('small')}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
              size === 'small'
                ? 'bg-amber-400 text-amber-950 shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            ✨ Small Win (+30 XP)
          </button>
          <button
            type="button"
            onClick={() => setSize('big')}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
              size === 'big'
                ? 'bg-gradient-to-r from-pink-500 to-violet-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            🏆 Big Achievement (+75 XP)
          </button>
        </div>

        <input
          type="text"
          placeholder="What did you accomplish? (e.g., Finished a tough workout, Shipped my project)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-400"
          required
        />
        <input
          type="text"
          placeholder="Add a proud reflection or note..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-amber-400"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as Category)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
            >
              {Object.entries(CATEGORY_META).map(([k, m]) => (
                <option key={k} value={k}>
                  {m.emoji} {m.label}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {WIN_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setIcon(em)}
                  className={`rounded-lg px-1.5 py-0.5 text-sm transition cursor-pointer ${
                    icon === em ? 'bg-white dark:bg-slate-700 shadow-sm scale-110' : 'opacity-70'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <motion.button
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-amber-400 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Celebrate & Save
          </motion.button>
        </div>
      </form>

      {/* Trophy Wall */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {achievements.map((ach) => {
            const meta = CATEGORY_META[ach.category];
            const isBig = ach.size === 'big' || ach.size === 'badge';
            return (
              <motion.div
                key={ach.id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                whileHover={{ y: -3 }}
                className={`group relative rounded-3xl p-4 ring-1 transition ${
                  isBig
                    ? 'bg-gradient-to-br from-amber-50 via-white to-pink-50 dark:from-slate-900 dark:via-slate-900 dark:to-violet-950/30 ring-amber-200 dark:ring-amber-900/50 shadow-sm'
                    : 'bg-white dark:bg-slate-900 ring-slate-200/70 dark:ring-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100/80 dark:bg-amber-900/40 text-2xl">
                    {ach.icon}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        ach.size === 'big'
                          ? 'bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300'
                          : ach.size === 'badge'
                            ? 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {ach.size === 'badge' ? 'Auto Badge' : `${ach.size} win`}
                    </span>
                    {!ach.isAutoBadge && (
                      <button
                        onClick={() => onDeleteAchievement(ach.id)}
                        className="opacity-0 group-hover:opacity-100 rounded-lg p-1 text-slate-400 hover:text-rose-500 transition cursor-pointer"
                        aria-label="Delete achievement"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
                  {ach.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {ach.description}
                </p>

                <div className="mt-3 flex items-center justify-between text-[10px] font-semibold text-slate-400">
                  <span className={`rounded-full px-2 py-0.5 ${meta.badgeBg} ${meta.badgeText}`}>
                    {meta.emoji} {meta.label}
                  </span>
                  <span>{new Date(ach.unlockedAt).toLocaleDateString()}</span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
