import { AnimatePresence, motion } from 'framer-motion';
import { Check, Flag, Plus, Target, Trash2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { CATEGORY_META } from '../constants';
import type { Category, GoalItem } from '../types';
import { getTodayStr } from '../utils/notifications';

interface GoalsViewProps {
  goals: GoalItem[];
  onAddGoal: (input: {
    title: string;
    description?: string;
    category: Category;
    timeframe: 'short-term' | 'long-term';
    targetDate: string;
    milestoneTitles: string[];
  }) => void;
  onToggleMilestone: (goalId: string, milestoneId: string) => void;
  onToggleGoalComplete: (goalId: string) => void;
  onDeleteGoal: (id: string) => void;
}

export function GoalsView({
  goals,
  onAddGoal,
  onToggleMilestone,
  onToggleGoalComplete,
  onDeleteGoal,
}: GoalsViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Category>('personal');
  const [timeframe, setTimeframe] = useState<'short-term' | 'long-term'>('short-term');
  const [targetDate, setTargetDate] = useState(getTodayStr());
  const [milestonesText, setMilestonesText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddGoal({
      title: title.trim(),
      description: description.trim() || undefined,
      category,
      timeframe,
      targetDate,
      milestoneTitles: milestonesText.split('\n'),
    });
    setTitle('');
    setDescription('');
    setMilestonesText('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-pink-100 dark:bg-pink-950/60 text-pink-600 dark:text-pink-300">
            <Target className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Goals & Big Plans
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Break dreams into milestones & celebrate every step!
            </p>
          </div>
        </div>

        <motion.button
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-pink-500/20 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Goal
        </motion.button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            onSubmit={handleSubmit}
            className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-md ring-1 ring-pink-200 dark:ring-pink-900/50 space-y-3"
          >
            <h3 className="font-display text-base font-bold">Create a New Goal</h3>
            <input
              type="text"
              placeholder="Goal title (e.g., Run a 5K, Launch Portfolio, Save $500)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-pink-400"
              required
            />
            <input
              type="text"
              placeholder="Why does this goal matter to you?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-pink-400"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              >
                {Object.entries(CATEGORY_META).map(([k, m]) => (
                  <option key={k} value={k}>
                    {m.emoji} {m.label}
                  </option>
                ))}
              </select>
              <select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value as 'short-term' | 'long-term')}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              >
                <option value="short-term">Short-Term (+100 XP)</option>
                <option value="long-term">Long-Term (+150 XP)</option>
              </select>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Milestones (one per line, optional)
              </label>
              <textarea
                rows={3}
                placeholder={'Step 1: Research & plan\nStep 2: First practice\nStep 3: Final push'}
                value={milestonesText}
                onChange={(e) => setMilestonesText(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-pink-600 px-4 py-2 text-xs font-bold text-white hover:bg-pink-500 cursor-pointer"
              >
                Save Goal
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="grid gap-5 md:grid-cols-2">
        <AnimatePresence mode="popLayout">
          {goals.map((goal) => {
            const meta = CATEGORY_META[goal.category];
            const msTotal = goal.milestones.length;
            const msDone = goal.milestones.filter((m) => m.completed).length;
            const pct = goal.completed
              ? 100
              : msTotal > 0
                ? Math.round((msDone / msTotal) * 100)
                : 0;

            return (
              <motion.div
                key={goal.id}
                layout
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className={`rounded-3xl p-5 shadow-sm ring-1 transition ${
                  goal.completed
                    ? 'bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/20 ring-emerald-300 dark:ring-emerald-800'
                    : 'bg-white dark:bg-slate-900 ring-slate-200/70 dark:ring-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${meta.badgeBg} ${meta.badgeText}`}
                    >
                      {meta.emoji} {meta.label}
                    </span>
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                      <Flag className="inline h-3 w-3 mr-1" />
                      {goal.timeframe}
                    </span>
                  </div>
                  <button
                    onClick={() => onDeleteGoal(goal.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-950/40 cursor-pointer"
                    aria-label="Delete goal"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <h3
                  className={`mt-2.5 font-display text-lg font-bold ${
                    goal.completed
                      ? 'text-emerald-800 dark:text-emerald-200'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {goal.title}
                </h3>
                {goal.description && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {goal.description}
                  </p>
                )}

                <div className="mt-3 flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <span>Target: {goal.targetDate}</span>
                  <span>{pct}%</span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ type: 'spring', stiffness: 120, damping: 16 }}
                    className="h-full rounded-full bg-gradient-to-r from-pink-500 via-violet-500 to-emerald-400"
                  />
                </div>

                {goal.milestones.length > 0 && (
                  <div className="mt-4 space-y-2">
                    {goal.milestones.map((ms) => (
                      <button
                        key={ms.id}
                        onClick={() => onToggleMilestone(goal.id, ms.id)}
                        className="flex w-full items-center gap-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-left text-xs transition hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            ms.completed
                              ? 'border-emerald-500 bg-emerald-500 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {ms.completed && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span
                          className={
                            ms.completed
                              ? 'line-through text-slate-400'
                              : 'font-medium text-slate-700 dark:text-slate-200'
                          }
                        >
                          {ms.title}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onToggleGoalComplete(goal.id)}
                  className={`mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-bold transition cursor-pointer ${
                    goal.completed
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'bg-gradient-to-r from-violet-600 to-pink-600 text-white shadow-md shadow-violet-500/20 hover:opacity-95'
                  }`}
                >
                  <Trophy className="h-4 w-4" />
                  {goal.completed ? 'Goal Achieved! (Click to reopen)' : `Complete Goal (+${goal.xpReward} XP)`}
                </motion.button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
