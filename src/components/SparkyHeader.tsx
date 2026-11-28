import { motion } from 'framer-motion';
import {
  Bell,
  Download,
  Flame,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getLevelTitle, xpForNextLevel } from '../constants';
import type { AppSettings, UserStats } from '../types';

interface SparkyHeaderProps {
  stats: UserStats;
  settings: AppSettings;
  nudgeCount: number;
  canInstall: boolean;
  onInstallClick: () => void;
  onToggleSound: () => void;
  onToggleDark: () => void;
  onOpenReminders: () => void;
  onOpenSettings: () => void;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function SparkyHeader({
  stats,
  settings,
  nudgeCount,
  canInstall,
  onInstallClick,
  onToggleSound,
  onToggleDark,
  onOpenReminders,
  onOpenSettings,
}: SparkyHeaderProps) {
  const nextXp = xpForNextLevel(stats.level);
  const progressPct = Math.min(100, Math.round((stats.xp / nextXp) * 100));

  return (
    <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-5 sm:p-6 text-white shadow-xl shadow-indigo-500/20">
      {/* Decorative floating blobs */}
      <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-12 left-1/3 h-36 w-36 rounded-full bg-amber-300/20 blur-2xl" />

      <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: Sparky mascot + Greeting */}
        <div className="flex items-center gap-4">
          <motion.div
            whileHover={{ scale: 1.1, rotate: [0, -8, 8, 0] }}
            whileTap={{ scale: 0.92 }}
            className="animate-float-slow flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-white/20 backdrop-blur-md ring-2 ring-white/30 shadow-lg"
            title="Sparky says: You've got this!"
          >
            <svg viewBox="0 0 64 64" className="h-10 w-10">
              <path
                d="M32 6 L38 22 L56 24 L42 35 L46 53 L32 43 L18 53 L22 35 L8 24 L26 22 Z"
                fill="#FDE047"
                stroke="#FFFBEB"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <circle cx="27" cy="29" r="2.3" fill="#4C1D95" />
              <circle cx="37" cy="29" r="2.3" fill="#4C1D95" />
              <path
                d="M27 35 Q32 39 37 35"
                fill="none"
                stroke="#4C1D95"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
            </svg>
          </motion.div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                {getGreeting()}, {settings.userName || 'Friend'}!
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-300/25 px-2.5 py-0.5 text-xs font-semibold text-amber-100 ring-1 ring-amber-200/40">
                <Flame className="h-3.5 w-3.5 text-amber-300" />
                {stats.streak}d streak
              </span>
            </div>
            <p className="mt-0.5 text-xs sm:text-sm text-indigo-100/90 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              <span>Every small step you tick off today is worth celebrating.</span>
            </p>
          </div>
        </div>

        {/* Right: Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {canInstall && (
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={onInstallClick}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-3 py-2 text-xs font-bold text-indigo-950 shadow-md hover:bg-amber-200 transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Install App
            </motion.button>
          )}

          <motion.button
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            onClick={onOpenReminders}
            className="relative rounded-xl bg-white/15 p-2.5 hover:bg-white/25 transition backdrop-blur-sm cursor-pointer"
            title="Reminders & Nudges"
            aria-label="Reminders and Nudges"
          >
            <Bell className="h-4 w-4" />
            {nudgeCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-violet-600">
                {nudgeCount}
              </span>
            )}
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            onClick={onToggleSound}
            className="rounded-xl bg-white/15 p-2.5 hover:bg-white/25 transition backdrop-blur-sm cursor-pointer"
            title={settings.soundEnabled ? 'Mute celebration sounds' : 'Enable celebration sounds'}
            aria-label="Toggle sound"
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4 opacity-70" />
            )}
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            onClick={onToggleDark}
            className="rounded-xl bg-white/15 p-2.5 hover:bg-white/25 transition backdrop-blur-sm cursor-pointer"
            title={settings.darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle dark mode"
          >
            {settings.darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            onClick={onOpenSettings}
            className="rounded-xl bg-white/15 p-2.5 hover:bg-white/25 transition backdrop-blur-sm cursor-pointer"
            title="Settings & Backup"
            aria-label="Settings"
          >
            <Settings className="h-4 w-4" />
          </motion.button>
        </div>
      </div>

      {/* Level & XP Bar */}
      <div className="relative z-10 mt-4 rounded-2xl bg-black/15 p-3 backdrop-blur-sm">
        <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
          <span className="flex items-center gap-1.5">
            <span className="rounded-lg bg-white/20 px-2 py-0.5 font-bold">Lv. {stats.level}</span>
            <span className="text-indigo-100">{getLevelTitle(stats.level)}</span>
          </span>
          <span className="text-amber-200">
            {stats.xp} / {nextXp} XP
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/20">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progressPct}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 18 }}
            className="h-full rounded-full bg-gradient-to-r from-amber-300 via-yellow-200 to-emerald-300"
          />
        </div>
      </div>
    </header>
  );
}
