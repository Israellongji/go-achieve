import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, Check, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORY_META } from '../constants';
import type { Category, Priority, TaskItem } from '../types';
import { getTodayStr } from '../utils/notifications';

interface WeeklyViewProps {
  tasks: TaskItem[];
  onAddTask: (input: Omit<TaskItem, 'id' | 'completed' | 'xpReward'>) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
}

function getWeekDays(startStr: string) {
  const [y, m, d] = startStr.split('-').map(Number);
  const base = new Date(y, m - 1, d);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(base);
    dt.setDate(base.getDate() + i);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const label = dt.toLocaleDateString(undefined, { weekday: 'short' });
    const num = dt.getDate();
    days.push({ iso, label, num, isToday: i === 0 });
  }
  return days;
}

export function WeeklyView({ tasks, onAddTask, onToggleTask, onDeleteTask }: WeeklyViewProps) {
  const today = getTodayStr();
  const weekDays = useMemo(() => getWeekDays(today), [today]);

  const [selectedDay, setSelectedDay] = useState<string>('all');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(today);
  const [priority, setPriority] = useState<Priority>('medium');
  const [category, setCategory] = useState<Category>('career');

  const weeklyTasks = tasks.filter((t) => t.scope === 'weekly' || t.dueDate >= today);
  const filteredTasks =
    selectedDay === 'all' ? weeklyTasks : weeklyTasks.filter((t) => t.dueDate === selectedDay);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask({
      title: title.trim(),
      scope: 'weekly',
      dueDate,
      priority,
      category,
    });
    setTitle('');
  };

  return (
    <div className="space-y-6">
      {/* 7-Day Interactive Strip */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-indigo-500" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              7-Day Weekly Planner
            </h2>
          </div>
          <button
            onClick={() => setSelectedDay('all')}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
              selectedDay === 'all'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            All Week ({weeklyTasks.length})
          </button>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {weekDays.map((day) => {
            const count = weeklyTasks.filter((t) => t.dueDate === day.iso && !t.completed).length;
            const active = selectedDay === day.iso;
            return (
              <motion.button
                key={day.iso}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  setSelectedDay(day.iso);
                  setDueDate(day.iso);
                }}
                className={`flex flex-col items-center rounded-2xl p-2.5 text-center transition cursor-pointer ring-1 ${
                  active
                    ? 'bg-indigo-600 text-white ring-indigo-600 shadow-md shadow-indigo-500/20'
                    : day.isToday
                      ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-200 ring-indigo-200 dark:ring-indigo-800'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 ring-slate-200/70 dark:ring-slate-700'
                }`}
              >
                <span className="text-[10px] font-bold uppercase opacity-80">{day.label}</span>
                <span className="mt-0.5 font-display text-base sm:text-lg font-bold">{day.num}</span>
                <span
                  className={`mt-1 h-1.5 w-1.5 rounded-full ${
                    count > 0 ? (active ? 'bg-amber-300' : 'bg-pink-500') : 'bg-transparent'
                  }`}
                />
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Add Weekly Task + List */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800">
        <form
          onSubmit={handleAdd}
          className="mb-5 space-y-2.5 rounded-2xl bg-indigo-50/70 dark:bg-slate-800/80 p-4"
        >
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder="Plan a weekly task..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
              required
            />
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-500 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Weekly Task
            </motion.button>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
            >
              <option value="low">Low Priority (+15 XP)</option>
              <option value="medium">Medium (+25 XP)</option>
              <option value="high">High Priority (+35 XP)</option>
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as Category)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
            >
              {Object.entries(CATEGORY_META).map(([k, m]) => (
                <option key={k} value={k}>
                  {m.emoji} {m.label}
                </option>
              ))}
            </select>
          </div>
        </form>

        <div className="space-y-2.5">
          <AnimatePresence mode="popLayout">
            {filteredTasks.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center text-sm text-slate-400">
                No tasks for this selection yet. Plan something exciting!
              </p>
            ) : (
              filteredTasks.map((task) => {
                const meta = CATEGORY_META[task.category];
                return (
                  <motion.div
                    key={task.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    className={`group flex items-center gap-3 rounded-2xl p-3.5 ring-1 transition ${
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
                          : 'border-slate-300 dark:border-slate-600 hover:border-indigo-500'
                      }`}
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
                        <span className="rounded-full bg-slate-200/70 dark:bg-slate-700 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                          📅 {task.dueDate}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeBg} ${meta.badgeText}`}
                        >
                          {meta.emoji} {meta.label}
                        </span>
                        <span className="rounded-full bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          +{task.xpReward} XP
                        </span>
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
      </div>
    </div>
  );
}
