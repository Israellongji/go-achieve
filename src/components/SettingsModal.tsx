import { AnimatePresence, motion } from 'framer-motion';
import { Download, RotateCcw, Smartphone, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { AppSettings } from '../types';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  canInstall: boolean;
  onInstallClick: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportBackup: () => void;
  onImportBackup: (json: string) => boolean;
  onResetAll: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  settings,
  canInstall,
  onInstallClick,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onResetAll,
  onClose,
}: SettingsModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportBackup(String(reader.result || ''));
      setImportMsg(ok ? 'Backup restored successfully!' : 'Invalid backup file.');
    };
    reader.readAsText(file);
  };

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
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-6 shadow-2xl ring-1 ring-slate-200 dark:ring-slate-800 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Settings & Backup
              </h2>
              <button
                onClick={onClose}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  value={settings.userName}
                  onChange={(e) => onUpdateSettings({ userName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Daily Incomplete-Task Nudge Time
                </label>
                <input
                  type="time"
                  value={settings.dailyNudgeTime}
                  onChange={(e) => onUpdateSettings({ dailyNudgeTime: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Install App Section */}
            <div className="rounded-2xl bg-violet-50 dark:bg-violet-950/40 p-4 ring-1 ring-violet-200/70 dark:ring-violet-800/60">
              <div className="flex items-center gap-2 text-xs font-bold text-violet-900 dark:text-violet-200">
                <Smartphone className="h-4 w-4" />
                Install Spark & Grow on Your Device
              </div>
              <p className="mt-1 text-xs text-violet-700/80 dark:text-violet-300/80">
                {canInstall
                  ? 'Ready to install! Click below to add Spark & Grow to your home screen or desktop.'
                  : 'In Chrome/Edge, click the Install icon in the address bar. On iPhone/iPad Safari, tap Share → Add to Home Screen.'}
              </p>
              {canInstall && (
                <button
                  onClick={onInstallClick}
                  className="mt-2.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-500 cursor-pointer"
                >
                  Install App Now
                </button>
              )}
            </div>

            {/* Backup & Restore */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                100% Private Local Data & Backup
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={onExportBackup}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export JSON
                </button>
                <button
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Restore JSON
                </button>
                <button
                  onClick={() => {
                    if (window.confirm('Reset all tasks, goals, and stats to starter template?')) {
                      onResetAll();
                      onClose();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-100 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
              {importMsg && (
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {importMsg}
                </p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
