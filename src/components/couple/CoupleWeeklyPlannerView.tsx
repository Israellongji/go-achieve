import { CalendarHeart, ChevronDown, ChevronUp, Clock, Lightbulb, Pencil, X } from 'lucide-react';
import { useState } from 'react';
import {
  PLANNER_THEME_PRESETS,
  WEEKDAY_NAMES,
  WEEKDAY_ORDER,
  buildDefaultPlannerDays,
  getPresetForTheme,
} from '../../content/coupleContent';
import type { CouplePlannerDay, PlannerThemeKey } from '../../types';

interface CoupleWeeklyPlannerViewProps {
  coupleId: string;
  plannerDays: CouplePlannerDay[];
  showFaithFeatures: boolean;
  onSaveDay: (day: CouplePlannerDay) => Promise<void>;
  onOpenPrayer: () => void;
}

const EMOJI_CHOICES = ['🙏', '📋', '💬', '☕', '🚀', '🎲', '🌿', '🎬', '🍽️', '💪', '📚', '🎉', '❤️', '✨'];

export function CoupleWeeklyPlannerView({
  coupleId,
  plannerDays,
  showFaithFeatures,
  onSaveDay,
  onOpenPrayer,
}: CoupleWeeklyPlannerViewProps) {
  const [todayDow] = useState(() => new Date().getDay());
  const defaults = buildDefaultPlannerDays(coupleId);
  const byDow = new Map<number, CouplePlannerDay>();
  for (const d of defaults) byDow.set(d.dayOfWeek, d);
  for (const d of plannerDays) byDow.set(d.dayOfWeek, d);

  const [editingDow, setEditingDow] = useState<number | null>(null);
  const [expandedDow, setExpandedDow] = useState<number | null>(todayDow);
  const [draft, setDraft] = useState<CouplePlannerDay | null>(null);

  const startEdit = (day: CouplePlannerDay) => {
    setEditingDow(day.dayOfWeek);
    setDraft({ ...day });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !draft.label.trim()) return;
    await onSaveDay({ ...draft, label: draft.label.trim() });
    setEditingDow(null);
    setDraft(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300">
            <CalendarHeart className="h-6 w-6" />
          </span>
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Weekly Couple Planner
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Give every day a joyful rhythm — like Game Night Fridays &amp; Prayer Sundays!
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {WEEKDAY_ORDER.map((dow) => {
          const day = byDow.get(dow)!;
          const preset = getPresetForTheme(day.themeKey);
          const isToday = dow === todayDow;
          const isExpanded = expandedDow === dow;
          const isEditing = editingDow === dow && draft;

          return (
            <div
              key={dow}
              className={`rounded-3xl bg-white dark:bg-slate-900 p-4 shadow-sm transition ring-1 ${
                isToday
                  ? 'ring-2 ring-pink-400 dark:ring-pink-600 shadow-pink-500/10'
                  : 'ring-slate-200/70 dark:ring-slate-800'
              } space-y-3`}
            >
              {isEditing ? (
                <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Edit {WEEKDAY_NAMES[dow]}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDow(null);
                        setDraft(null);
                      }}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Theme Preset
                    </label>
                    <select
                      value={draft.themeKey}
                      onChange={(e) => {
                        const key = e.target.value as PlannerThemeKey;
                        const p = getPresetForTheme(key);
                        setDraft({
                          ...draft,
                          themeKey: key,
                          emoji: key === 'custom' ? draft.emoji : p.emoji,
                          label: key === 'custom' ? draft.label : p.label,
                        });
                      }}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white"
                    >
                      {PLANNER_THEME_PRESETS.map((p) => (
                        <option key={p.key} value={p.key}>
                          {p.emoji} {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Day Label
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={draft.label}
                        onChange={(e) => setDraft({ ...draft, label: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Time
                      </label>
                      <input
                        type="time"
                        value={draft.plannedTime || ''}
                        onChange={(e) => setDraft({ ...draft, plannedTime: e.target.value || undefined })}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-2 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {EMOJI_CHOICES.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setDraft({ ...draft, emoji: em })}
                        className={`flex h-7 w-7 items-center justify-center rounded-lg text-sm cursor-pointer ${
                          draft.emoji === em
                            ? 'bg-pink-100 dark:bg-pink-950/60 ring-2 ring-pink-500'
                            : 'bg-slate-50 dark:bg-slate-800'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={2}
                    maxLength={500}
                    value={draft.notes || ''}
                    onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                    placeholder="Notes or ideas for this day…"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none"
                  />

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Save {WEEKDAY_NAMES[dow]}
                  </button>
                </form>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl ${preset.accentBg}`}
                      >
                        {day.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                            {WEEKDAY_NAMES[dow]}
                          </span>
                          {isToday && (
                            <span className="rounded-full bg-pink-500 px-2 py-0.5 text-[9px] font-extrabold uppercase text-white">
                              Today
                            </span>
                          )}
                        </div>
                        <h4 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                          {day.label}
                        </h4>
                        {day.plannedTime && (
                          <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            <Clock className="h-3 w-3" />
                            {day.plannedTime}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => startEdit(day)}
                      aria-label={`Edit ${WEEKDAY_NAMES[dow]}`}
                      className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-600 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {day.notes && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{day.notes}</p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setExpandedDow(isExpanded ? null : dow)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      <Lightbulb className="h-3 w-3" />
                      Suggested ideas
                      {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>

                    {day.themeKey === 'prayer' && showFaithFeatures && (
                      <button
                        type="button"
                        onClick={onOpenPrayer}
                        className="rounded-full bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1 text-[10px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 cursor-pointer"
                      >
                        Open Prayer →
                      </button>
                    )}
                  </div>

                  {isExpanded && (
                    <ul className="space-y-1 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs text-slate-600 dark:text-slate-300">
                      {preset.ideas.map((idea) => (
                        <li key={idea}>• {idea}</li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
