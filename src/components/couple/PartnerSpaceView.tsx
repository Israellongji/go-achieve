import { CalendarDays, Check, CheckSquare, Loader2, Lock, Target, Trophy } from 'lucide-react';
import { useState } from 'react';
import { CATEGORY_META } from '../../constants';
import type {
  AccessGrantMap,
  CheerItem,
  CheerTargetType,
  PartnerProfile,
  PartnerSpaceData,
  ShareSection,
} from '../../types';
import { CheerBar } from './CheerBar';
import { UserAvatar } from '../UserAvatar';

const SECTIONS: { key: ShareSection; label: string; icon: typeof CheckSquare }[] = [
  { key: 'activities', label: 'Activities', icon: CalendarDays },
  { key: 'tasks', label: 'Tasks', icon: CheckSquare },
  { key: 'goals', label: 'Goals', icon: Target },
  { key: 'achievements', label: 'Wins', icon: Trophy },
];

interface PartnerSpaceViewProps {
  partner: PartnerProfile;
  partnerGrants: AccessGrantMap;
  partnerSpace: PartnerSpaceData;
  loading: boolean;
  cheers: CheerItem[];
  currentUserId: string | null;
  onSendCheer: (targetType: CheerTargetType, targetId: string, emoji: string, message?: string) => void;
  onDeleteCheer: (id: string) => void;
}

export function PartnerSpaceView({
  partner,
  partnerGrants,
  partnerSpace,
  loading,
  cheers,
  currentUserId,
  onSendCheer,
  onDeleteCheer,
}: PartnerSpaceViewProps) {
  const firstOpen = SECTIONS.find((s) => partnerGrants[s.key])?.key ?? 'goals';
  const [section, setSection] = useState<ShareSection>(firstOpen);

  const isGranted = partnerGrants[section];
  const anyGranted = SECTIONS.some((s) => partnerGrants[s.key]);

  return (
    <div className="space-y-4">
      {/* Partner summary header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white dark:bg-slate-900 p-4 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800">
        <div className="flex items-center gap-3">
          <UserAvatar
            url={partner.avatarUrl}
            emoji={partner.avatarEmoji}
            name={partner.displayName}
            className="h-11 w-11 rounded-full bg-pink-100 dark:bg-pink-950/50 ring-2 ring-pink-200 dark:ring-pink-900"
            emojiClassName="text-2xl"
          />
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {partner.displayName}’s Personal Space
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Read-only view · send cheers to encourage them!
              {partner.level ? ` · Lv.${partner.level}` : ''}
              {partner.streak ? ` · ${partner.streak}d streak` : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Section tabs */}
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-white dark:bg-slate-900 p-1.5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800">
        {SECTIONS.map(({ key, label, icon: Icon }) => {
          const active = section === key;
          const open = partnerGrants[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {open ? <Icon className="h-3.5 w-3.5 shrink-0" /> : <Lock className="h-3.5 w-3.5 shrink-0 opacity-60" />}
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-3xl bg-white dark:bg-slate-900 py-14 ring-1 ring-slate-200/70 dark:ring-slate-800">
          <Loader2 className="h-6 w-6 animate-spin text-pink-500" />
          <p className="mt-2 text-xs font-semibold text-slate-400">Loading {partner.displayName}’s space…</p>
        </div>
      ) : !isGranted ? (
        <div className="flex flex-col items-center text-center rounded-3xl bg-white dark:bg-slate-900 p-10 ring-1 ring-slate-200/70 dark:ring-slate-800">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">
            <Lock className="h-6 w-6" />
          </span>
          <h4 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
            {partner.displayName} keeps their {section} private right now
          </h4>
          <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
            {anyGranted
              ? 'Switch to one of the unlocked tabs above to peek in and cheer them on!'
              : `Whenever ${partner.displayName} chooses to share a section from Privacy & Sharing, it will appear here right away.`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Activities */}
          {section === 'activities' &&
            (partnerSpace.activities.length === 0 ? (
              <EmptyState text={`${partner.displayName} hasn’t logged any activities yet.`} />
            ) : (
              partnerSpace.activities.map((act) => {
                const cat = CATEGORY_META[act.category];
                return (
                  <div
                    key={act.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 p-4 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                            act.completed
                              ? 'bg-emerald-500 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-transparent ring-1 ring-slate-300 dark:ring-slate-600'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-bold ${
                              act.completed
                                ? 'line-through text-slate-400'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {act.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {act.date} · {act.startTime}–{act.endTime}
                          </p>
                          {act.notes && (
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{act.notes}</p>
                          )}
                        </div>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${cat.badgeBg} ${cat.badgeText}`}>
                        {cat.emoji} {cat.label}
                      </span>
                    </div>
                    <CheerBar
                      targetType="activity"
                      targetId={act.id}
                      cheers={cheers}
                      currentUserId={currentUserId}
                      partnerName={partner.displayName}
                      onSendCheer={onSendCheer}
                      onDeleteCheer={onDeleteCheer}
                    />
                  </div>
                );
              })
            ))}

          {/* Tasks */}
          {section === 'tasks' &&
            (partnerSpace.tasks.length === 0 ? (
              <EmptyState text={`${partner.displayName} doesn’t have any personal tasks yet.`} />
            ) : (
              partnerSpace.tasks.map((task) => {
                const cat = CATEGORY_META[task.category];
                return (
                  <div
                    key={task.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 p-4 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                            task.completed
                              ? 'bg-emerald-500 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-transparent ring-1 ring-slate-300 dark:ring-slate-600'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-bold ${
                              task.completed
                                ? 'line-through text-slate-400'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {task.scope} · due {task.dueDate}
                            {task.dueTime ? ` at ${task.dueTime}` : ''} · {task.priority} priority
                          </p>
                        </div>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${cat.badgeBg} ${cat.badgeText}`}>
                        {cat.emoji}
                      </span>
                    </div>
                    <CheerBar
                      targetType="task"
                      targetId={task.id}
                      cheers={cheers}
                      currentUserId={currentUserId}
                      partnerName={partner.displayName}
                      onSendCheer={onSendCheer}
                      onDeleteCheer={onDeleteCheer}
                    />
                  </div>
                );
              })
            ))}

          {/* Goals */}
          {section === 'goals' &&
            (partnerSpace.goals.length === 0 ? (
              <EmptyState text={`${partner.displayName} hasn’t added any personal goals yet.`} />
            ) : (
              partnerSpace.goals.map((goal) => {
                const cat = CATEGORY_META[goal.category];
                const doneMs = goal.milestones.filter((m) => m.completed).length;
                const totalMs = goal.milestones.length;
                const pct = totalMs > 0 ? Math.round((doneMs / totalMs) * 100) : goal.completed ? 100 : 0;
                return (
                  <div
                    key={goal.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 p-4 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {goal.completed ? '🏆 ' : ''}
                          {goal.title}
                        </p>
                        {goal.description && (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{goal.description}</p>
                        )}
                        <p className="mt-1 text-[11px] font-semibold text-slate-400">
                          {goal.timeframe} · target {goal.targetDate}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${cat.badgeBg} ${cat.badgeText}`}>
                        {cat.emoji} {cat.label}
                      </span>
                    </div>

                    {totalMs > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          <span>Milestones</span>
                          <span>
                            {doneMs}/{totalMs} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-pink-500 to-violet-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <ul className="space-y-1 pt-1">
                          {goal.milestones.map((ms) => (
                            <li key={ms.id} className="flex items-center gap-2 text-xs">
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded ${
                                  ms.completed
                                    ? 'bg-emerald-500 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 ring-1 ring-slate-300 dark:ring-slate-600'
                                }`}
                              >
                                {ms.completed && <Check className="h-3 w-3" />}
                              </span>
                              <span
                                className={
                                  ms.completed ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'
                                }
                              >
                                {ms.title}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <CheerBar
                      targetType="goal"
                      targetId={goal.id}
                      cheers={cheers}
                      currentUserId={currentUserId}
                      partnerName={partner.displayName}
                      onSendCheer={onSendCheer}
                      onDeleteCheer={onDeleteCheer}
                    />
                  </div>
                );
              })
            ))}

          {/* Achievements */}
          {section === 'achievements' &&
            (partnerSpace.achievements.length === 0 ? (
              <EmptyState text={`${partner.displayName} hasn’t logged any personal wins yet.`} />
            ) : (
              partnerSpace.achievements.map((ach) => (
                <div
                  key={ach.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 p-4 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/50 text-xl">
                      {ach.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{ach.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{ach.description}</p>
                      <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {ach.size} · {new Date(ach.unlockedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <CheerBar
                    targetType="achievement"
                    targetId={ach.id}
                    cheers={cheers}
                    currentUserId={currentUserId}
                    partnerName={partner.displayName}
                    onSendCheer={onSendCheer}
                    onDeleteCheer={onDeleteCheer}
                  />
                </div>
              ))
            ))}
        </div>
      )}
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-3xl bg-white dark:bg-slate-900 p-8 text-center text-xs font-semibold text-slate-400 ring-1 ring-slate-200/70 dark:ring-slate-800">
      {text}
    </div>
  );
}
