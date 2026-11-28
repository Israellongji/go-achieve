import { AnimatePresence, motion } from 'framer-motion';
import { Check, Clock, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { CATEGORY_META } from '../constants';
import type { ActivityBlock, Category, Priority, TaskItem } from '../types';
import { getTodayStr } from '../utils/notifications';

interface TodayViewProps {
  activities: ActivityBlock[];
  tasks: TaskItem[];
  onAddActivity: (input: Omit<ActivityBlock, 'id' | 'completed'>) => void;
  onToggleActivity: (id: string) => void;
  onDeleteActivity: (id: string) => void;
  onAddTask: (input: Omit<TaskItem, 'id' | 'completed' | 'xpReward'>) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
}

export function TodayView({
  activities,
  tasks,
  onAddActivity,
  onToggleActivity,
  onDeleteActivity,
  onAddTask,
  onToggleTask,
  onDeleteTask,
}: TodayViewProps) {
  const today = getTodayStr();
  const todayActivities = activities.filter((a) => a.date === today);
  const todayTasks = tasks.filter((t) => t.scope === 'daily' || t.dueDate === today);

  const totalItems = todayActivities.length + todayTasks.length;
  const doneItems =
    todayActivities.filter((a) => a.completed).length +
    todayTasks.filter((t) => t.completed).length;
  const pct = totalItems === 0 ? 0 : Math.round((doneItems / totalItems) * 100);

  // Add Activity Form State
  const [showActForm, setShowActForm] = useState(false);
  const [actTitle, setActTitle] = useState('');
  const [actStart, setActStart] = useState('09:00');
  const [actEnd, setActEnd] = useState('10:00');
  const [actCat, setActCat] = useState<Category>('personal');
  const [actNotes, setActNotes] = useState('');

  // Add Daily Task Form State
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<Priority>('medium');
  const [taskCat, setTaskCat] = useState<Category>('personal');
  const [taskTime, setTaskTime] = useState('');

  const handleAddActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actTitle.trim()) return;
    onAddActivity({
      title: actTitle.trim(),
      date: today,
      startTime: actStart,
      endTime: actEnd,
      category: actCat,
      notes: actNotes.trim() || undefined,
    });
    setActTitle('');
    setActNotes('');
    setShowActForm(false);
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onAddTask({
      title: taskTitle.trim(),
      scope: 'daily',
      dueDate: today,
      dueTime: taskTime || undefined,
      priority: taskPriority,
      category: taskCat,
    });
    setTaskTitle('');
    setTaskTime('');
  };

  return (
    <div className="space-y-6">
      {/* Daily Progress Summary Card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Today’s Momentum
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {doneItems} of {totalItems} planned items completed ({pct}%)
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-violet-50 dark:bg-violet-950/50 px-3.5 py-2 text-xs font-bold text-violet-700 dark:text-violet-300">
            <Sparkles className="h-4 w-4 text-amber-500" />
            {pct === 100 && totalItems > 0
              ? 'All done today! Superstar!'
              : pct >= 50
                ? 'Over halfway there!'
                : 'Let’s make today count!'}
          </div>
        </div>
        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 16 }}
            className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-amber-400"
          />
        </div>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left Column: Daily Activity Schedule */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Daily Schedule
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Time-blocked activities for today
              </p>
            </div>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowActForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-500 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Activity
            </motion.button>
          </div>

          <AnimatePresence>
            {showActForm && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleAddActivity}
                className="mb-4 overflow-hidden rounded-2xl bg-indigo-50/70 dark:bg-slate-800/80 p-4 space-y-3"
              >
                <input
                  type="text"
                  placeholder="Activity name (e.g., Morning Workout, Study Session)"
                  value={actTitle}
                  onChange={(e) => setActTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
                  required
                />
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Start
                    </label>
                    <input
                      type="time"
                      value={actStart}
                      onChange={(e) => setActStart(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      End
                    </label>
                    <input
                      type="time"
                      value={actEnd}
                      onChange={(e) => setActEnd(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Category
                    </label>
                    <select
                      value={actCat}
                      onChange={(e) => setActCat(e.target.value as Category)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    >
                      {Object.entries(CATEGORY_META).map(([k, m]) => (
                        <option key={k} value={k}>
                          {m.emoji} {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Optional note..."
                  value={actNotes}
                  onChange={(e) => setActNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-400"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowActForm(false)}
                    className="rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-indigo-500 cursor-pointer"
                  >
                    Save Activity
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="space-y-2.5">
            <AnimatePresence mode="popLayout">
              {todayActivities.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center text-sm text-slate-400">
                  No activities scheduled for today yet. Add one above!
                </p>
              ) : (
                todayActivities.map((act) => {
                  const meta = CATEGORY_META[act.category];
                  return (
                    <motion.div
                      key={act.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      whileHover={{ y: -2 }}
                      className={`group flex items-start gap-3 rounded-2xl p-3.5 transition ring-1 ${
                        act.completed
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/20 ring-emerald-200 dark:ring-emerald-900/50'
                          : 'bg-slate-50/80 dark:bg-slate-800/50 ring-slate-200/70 dark:ring-slate-700/70'
                      }`}
                    >
                      <motion.button
                        whileTap={{ scale: 0.8 }}
                        onClick={() => onToggleActivity(act.id)}
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition cursor-pointer ${
                          act.completed
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:border-indigo-500'
                        }`}
                        aria-label={`Mark ${act.title} complete`}
                      >
                        {act.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </motion.button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-300">
                            <Clock className="h-3 w-3" />
                            {act.startTime} – {act.endTime}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeBg} ${meta.badgeText}`}
                          >
                            {meta.emoji} {meta.label}
                          </span>
                        </div>
                        <p
                          className={`mt-1 text-sm font-semibold ${
                            act.completed
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {act.title}
                        </p>
                        {act.notes && (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {act.notes}
                          </p>
                        )}
                      </div>

                      <button
                        onClick={() => onDeleteActivity(act.id)}
                        className="opacity-0 group-hover:opacity-100 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-950/50 transition cursor-pointer"
                        aria-label="Delete activity"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* Right Column: Daily Tasks */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800">
          <div className="mb-4">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Daily To-Do Tasks
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tick tasks off for instant confetti & XP!
            </p>
          </div>

          <form onSubmit={handleAddTask} className="mb-4 space-y-2 rounded-2xl bg-violet-50/70 dark:bg-slate-800/80 p-3.5">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Add a task for today..."
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-400"
                required
              />
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.95 }}
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-violet-500 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add
              </motion.button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as Priority)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
              >
                <option value="low">Low Priority (+15 XP)</option>
                <option value="medium">Medium (+25 XP)</option>
                <option value="high">High Priority (+35 XP)</option>
              </select>
              <select
                value={taskCat}
                onChange={(e) => setTaskCat(e.target.value as Category)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
              >
                {Object.entries(CATEGORY_META).map(([k, m]) => (
                  <option key={k} value={k}>
                    {m.emoji} {m.label}
                  </option>
                ))}
              </select>
              <input
                type="time"
                value={taskTime}
                onChange={(e) => setTaskTime(e.target.value)}
                title="Optional reminder time"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
              />
            </div>
          </form>

          <div className="space-y-2.5">
            <AnimatePresence mode="popLayout">
              {todayTasks.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center text-sm text-slate-400">
                  No daily tasks yet — add your first win above!
                </p>
              ) : (
                todayTasks.map((task) => {
                  const meta = CATEGORY_META[task.category];
                  return (
                    <motion.div
                      key={task.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      whileHover={{ y: -2 }}
                      className={`group flex items-center gap-3 rounded-2xl p-3.5 transition ring-1 ${
                        task.completed
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/20 ring-emerald-200 dark:ring-emerald-900/50'
                          : 'bg-slate-50/80 dark:bg-slate-800/50 ring-slate-200/70 dark:ring-slate-700/70'
                      }`}
                    >
                      <motion.button
                        whileTap={{ scale: 0.78 }}
                        onClick={() => onToggleTask(task.id)}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition cursor-pointer ${
                          task.completed
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:border-violet-500'
                        }`}
                        aria-label={`Mark ${task.title} complete`}
                      >
                        {task.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </motion.button>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold ${
                            task.completed
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeBg} ${meta.badgeText}`}
                          >
                            {meta.emoji} {meta.label}
                          </span>
                          <span className="rounded-full bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            +{task.xpReward} XP
                          </span>
                          {task.dueTime && (
                            <span className="text-[10px] font-semibold text-slate-400">
                              ⏰ {task.dueTime}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => onDeleteTask(task.id)}
                        className="opacity-0 group-hover:opacity-100 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-950/50 transition cursor-pointer"
                        aria-label="Delete task"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </section>
      </div>
    </div>
  );
}
