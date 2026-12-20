import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Bell, BellOff, BellRing, CheckCircle2, Loader2, Send, Smartphone, X } from 'lucide-react';
import { needsIosHomeScreenInstall } from '../lib/push';
import type { PendingNudge } from '../types';

interface RemindersPanelProps {
  open: boolean;
  nudges: PendingNudge[];
  pushSubscribed: boolean;
  pushBusy: boolean;
  pushFeedback: { ok: boolean; message: string } | null;
  permissionStatus: NotificationPermission | 'unsupported';
  onClose: () => void;
  onEnablePush: () => void;
  onDisablePush: () => void;
  onTestPush: () => void;
  onNavigateTab: (tab: 'today' | 'weekly' | 'goals') => void;
}

export function RemindersPanel({
  open,
  nudges,
  pushSubscribed,
  pushBusy,
  pushFeedback,
  permissionStatus,
  onClose,
  onEnablePush,
  onDisablePush,
  onTestPush,
  onNavigateTab,
}: RemindersPanelProps) {
  const needsIosInstall = needsIosHomeScreenInstall();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 p-6 shadow-2xl ring-1 ring-slate-200 dark:ring-slate-800 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300">
                  <BellRing className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Reminders &amp; Push Alerts
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Works even when the app is closed!
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                aria-label="Close reminders"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* iOS Install First Guide */}
            {needsIosInstall && (
              <div className="flex items-start gap-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 p-3.5 ring-1 ring-amber-200 dark:ring-amber-900 text-xs text-amber-900 dark:text-amber-200">
                <Smartphone className="h-5 w-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="font-bold">Install first on iPhone/iPad</p>
                  <p className="mt-0.5 opacity-90">
                    Apple only allows Web Push inside an installed app. Tap Safari’s <strong>Share</strong> icon →{' '}
                    <strong>Add to Home Screen</strong>, then open Spark &amp; Grow from your Home Screen to enable
                    notifications.
                  </p>
                </div>
              </div>
            )}

            {/* Real Web Push Banner */}
            <div className="rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 p-4 ring-1 ring-indigo-200/70 dark:ring-indigo-800/60 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs">
                  <p className="font-bold text-indigo-900 dark:text-indigo-200">
                    Real Web Push:{' '}
                    {pushSubscribed
                      ? 'Active on this device ✓'
                      : permissionStatus === 'denied'
                        ? 'Blocked in browser settings'
                        : permissionStatus === 'unsupported'
                          ? 'Not supported here'
                          : 'Not enabled yet'}
                  </p>
                  <p className="text-indigo-700/80 dark:text-indigo-300/80">
                    Get reminders, love notes, quiz reveals &amp; cheers even when closed.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!pushSubscribed ? (
                    <button
                      type="button"
                      disabled={pushBusy || permissionStatus === 'unsupported' || needsIosInstall}
                      onClick={onEnablePush}
                      className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
                    >
                      {pushBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bell className="h-3.5 w-3.5" />}
                      Enable Push
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={pushBusy}
                        onClick={onTestPush}
                        className="inline-flex items-center gap-1 rounded-xl bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-300 ring-1 ring-indigo-200 dark:ring-indigo-700 hover:bg-indigo-50 cursor-pointer"
                      >
                        {pushBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3 w-3" />}
                        Test Push
                      </button>
                      <button
                        type="button"
                        disabled={pushBusy}
                        onClick={onDisablePush}
                        aria-label="Disable push on this device"
                        className="inline-flex items-center gap-1 rounded-xl bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-300 cursor-pointer"
                      >
                        <BellOff className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              {pushFeedback && (
                <p
                  className={`text-[11px] font-semibold ${
                    pushFeedback.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {pushFeedback.message}
                </p>
              )}
            </div>

            {/* Nudge List */}
            <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {nudges.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-6 text-center">
                  <CheckCircle2 className="h-8 w-8 text-emerald-500 mb-2" />
                  <p className="font-display text-sm font-bold text-emerald-800 dark:text-emerald-200">
                    You’re all caught up!
                  </p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">
                    No overdue tasks or missed goals right now. Amazing work!
                  </p>
                </div>
              ) : (
                nudges.map((nudge) => (
                  <div
                    key={nudge.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 ring-1 ring-slate-200/70 dark:ring-slate-700"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{nudge.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{nudge.message}</p>
                    </div>
                    <button
                      onClick={() => {
                        onNavigateTab(nudge.targetTab);
                        onClose();
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-500 cursor-pointer"
                    >
                      Go
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
