import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Bell, BellRing, CheckCircle2, X } from 'lucide-react';
import type { PendingNudge } from '../types';

interface RemindersPanelProps {
  open: boolean;
  nudges: PendingNudge[];
  notificationsEnabled: boolean;
  permissionStatus: NotificationPermission | 'unsupported';
  onClose: () => void;
  onEnableNotifications: () => void;
  onTestNotification: () => void;
  onNavigateTab: (tab: 'today' | 'weekly' | 'goals') => void;
}

export function RemindersPanel({
  open,
  nudges,
  notificationsEnabled,
  permissionStatus,
  onClose,
  onEnableNotifications,
  onTestNotification,
  onNavigateTab,
}: RemindersPanelProps) {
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
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 p-6 shadow-2xl ring-1 ring-slate-200 dark:ring-slate-800"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300">
                  <BellRing className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Reminders & Gentle Nudges
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Friendly check-ins when tasks or goals need a little love
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Notification Permission Banner */}
            <div className="mb-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 p-3.5 ring-1 ring-indigo-200/70 dark:ring-indigo-800/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs">
                  <p className="font-bold text-indigo-900 dark:text-indigo-200">
                    App Notifications:{' '}
                    {permissionStatus === 'granted' && notificationsEnabled
                      ? 'Active & Ready'
                      : permissionStatus === 'denied'
                        ? 'Blocked in Browser Settings'
                        : 'Not Enabled Yet'}
                  </p>
                  <p className="text-indigo-700/80 dark:text-indigo-300/80">
                    Get notified on your device when tasks or goals are still pending.
                  </p>
                </div>
                <div className="flex gap-2">
                  {permissionStatus !== 'granted' || !notificationsEnabled ? (
                    <button
                      onClick={onEnableNotifications}
                      className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500 cursor-pointer"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      Enable
                    </button>
                  ) : (
                    <button
                      onClick={onTestNotification}
                      className="rounded-xl bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-300 ring-1 ring-indigo-200 dark:ring-indigo-700 hover:bg-indigo-50 cursor-pointer"
                    >
                      Send Test
                    </button>
                  )}
                </div>
              </div>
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
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        {nudge.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {nudge.message}
                      </p>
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
