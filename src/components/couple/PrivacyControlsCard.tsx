import { CalendarDays, CheckSquare, Loader2, ShieldCheck, Target, Trophy, Unlink } from 'lucide-react';
import { useState } from 'react';
import type { AccessGrantMap, PartnerProfile, ShareSection } from '../../types';

const SECTION_META: {
  key: ShareSection;
  label: string;
  desc: string;
  icon: typeof CheckSquare;
}[] = [
  { key: 'activities', label: "Today's Activities", desc: 'Your daily time blocks & progress', icon: CalendarDays },
  { key: 'tasks', label: 'Personal Tasks', desc: 'Your daily & weekly personal to-dos', icon: CheckSquare },
  { key: 'goals', label: 'Goals & Milestones', desc: 'Your short- and long-term goals', icon: Target },
  { key: 'achievements', label: 'Achievements & Wins', desc: 'Your personal wins & auto-badges', icon: Trophy },
];

interface PrivacyControlsCardProps {
  partner: PartnerProfile;
  myGrants: AccessGrantMap;
  partnerGrants?: AccessGrantMap;
  onToggleGrant: (section: ShareSection) => void;
  showUnlink?: boolean;
  onUnlink?: () => Promise<{ error: string | null }>;
  compact?: boolean;
}

export function PrivacyControlsCard({
  partner,
  myGrants,
  partnerGrants,
  onToggleGrant,
  showUnlink = false,
  onUnlink,
  compact = false,
}: PrivacyControlsCardProps) {
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [unlinking, setUnlinking] = useState(false);

  const handleUnlink = async () => {
    if (!onUnlink) return;
    setUnlinking(true);
    await onUnlink();
    setUnlinking(false);
    setConfirmUnlink(false);
  };

  const partnerSharedLabels = partnerGrants
    ? SECTION_META.filter((s) => partnerGrants[s.key]).map((s) => s.label)
    : [];

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-5'}>
      <div
        className={
          compact
            ? 'space-y-2'
            : 'rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-4'
        }
      >
        {!compact && (
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Share Your Personal Space
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose what {partner.displayName} {partner.avatarEmoji} can view (always read-only). Changes take
                effect instantly.
              </p>
            </div>
          </div>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {SECTION_META.map(({ key, label, desc, icon: Icon }) => {
            const on = myGrants[key];
            return (
              <div key={key} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      on
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{label}</p>
                    {!compact && <p className="text-[11px] text-slate-500 dark:text-slate-400">{desc}</p>}
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`Allow ${partner.displayName} to view ${label}`}
                  onClick={() => onToggleGrant(key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
                    on ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                      on ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* What partner shares with you */}
      {!compact && partnerGrants && (
        <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 p-4 ring-1 ring-indigo-200/70 dark:ring-indigo-900/60">
          <p className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
            What {partner.displayName} shares with you:
          </p>
          {partnerSharedLabels.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {partnerSharedLabels.map((lbl) => (
                <span
                  key={lbl}
                  className="rounded-full bg-white dark:bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-200 dark:ring-indigo-800"
                >
                  {lbl}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-xs text-indigo-700/80 dark:text-indigo-300/80">
              {partner.displayName} hasn’t shared any personal sections yet.
            </p>
          )}
        </div>
      )}

      {/* Unlink couple */}
      {showUnlink && onUnlink && (
        <div className="rounded-2xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/25 p-4 space-y-2.5">
          <p className="text-xs font-bold text-rose-700 dark:text-rose-300">Disconnect couple space</p>
          {!confirmUnlink ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-rose-700/80 dark:text-rose-300/80">
                Your personal planner stays completely safe. Shared couple items will be removed.
              </p>
              <button
                type="button"
                onClick={() => setConfirmUnlink(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
              >
                <Unlink className="h-3.5 w-3.5" />
                Unlink
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-rose-800 dark:text-rose-200">
                Are you sure you want to unlink from {partner.displayName}? Shared tasks, goals, wins, and cheers
                will be deleted for both of you.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={unlinking}
                  onClick={() => void handleUnlink()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
                >
                  {unlinking && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Yes, unlink couple
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmUnlink(false)}
                  className="rounded-xl px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
