import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CalendarDays,
  CalendarHeart,
  CheckSquare,
  Download,
  Eye,
  Flame,
  HandHeart,
  Heart,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircleHeart,
  MessageSquareHeart,
  Moon,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getLevelTitle, xpForNextLevel } from '../constants';
import { SparkyMascot } from '../pages/auth/AuthUI';
import type { PartnerProfile, UserStats, UsSubTab } from '../types';
import { UserAvatar } from './UserAvatar';

export type AppTabKey = 'today' | 'weekly' | 'goals' | 'achievements' | 'us';

const PERSONAL_ITEMS: { key: Exclude<AppTabKey, 'us'>; label: string; icon: typeof CheckSquare }[] = [
  { key: 'today', label: 'Today', icon: CheckSquare },
  { key: 'weekly', label: 'Weekly', icon: CalendarDays },
  { key: 'goals', label: 'Goals', icon: Target },
  { key: 'achievements', label: 'Achievements', icon: Trophy },
];

const US_SUB_ITEMS: { key: UsSubTab; label: string; icon: typeof Sparkles; faithOnly?: boolean }[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'quiz', label: 'Daily Quiz', icon: HelpCircle },
  { key: 'ask', label: 'Ask Each Other', icon: MessageSquareHeart },
  { key: 'topics', label: 'Daily Topic', icon: MessageCircleHeart },
  { key: 'planner', label: 'Weekly Planner', icon: CalendarHeart },
  { key: 'prayer', label: 'Prayer & Reflection', icon: HandHeart, faithOnly: true },
  { key: 'shared', label: 'Shared Space', icon: Sparkles },
  { key: 'partner', label: "Partner's Space", icon: Eye },
  { key: 'privacy', label: 'Privacy & Sharing', icon: ShieldCheck },
];

interface AppSidebarProps {
  activeTab: AppTabKey;
  usSubTab: UsSubTab;
  onSelectTab: (tab: AppTabKey) => void;
  onSelectUsSubTab: (sub: UsSubTab) => void;
  userName: string;
  userAvatar: string;
  userAvatarUrl?: string | null;
  stats: UserStats;
  partner: PartnerProfile | null;
  grantedCount: number;
  pendingAskCount: number;
  unreadLoveNotesCount: number;
  showFaithFeatures: boolean;
  nudgeCount: number;
  soundEnabled: boolean;
  darkMode: boolean;
  canInstall: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onInstallClick: () => void;
  onToggleSound: () => void;
  onToggleDark: () => void;
  onOpenReminders: () => void;
  onOpenSettings: () => void;
  onSignOut: () => void;
}

function SidebarContent(props: Omit<AppSidebarProps, 'mobileOpen'> & { isMobile?: boolean }) {
  const {
    activeTab,
    usSubTab,
    onSelectTab,
    onSelectUsSubTab,
    userName,
    userAvatar,
    userAvatarUrl,
    stats,
    partner,
    grantedCount,
    pendingAskCount,
    unreadLoveNotesCount,
    showFaithFeatures,
    nudgeCount,
    soundEnabled,
    darkMode,
    canInstall,
    isMobile,
    onCloseMobile,
    onInstallClick,
    onToggleSound,
    onToggleDark,
    onOpenReminders,
    onOpenSettings,
    onSignOut,
  } = props;

  const nextXp = xpForNextLevel(stats.level);
  const progressPct = Math.min(100, Math.round((stats.xp / nextXp) * 100));

  const goTab = (tab: AppTabKey) => {
    onSelectTab(tab);
    if (isMobile) onCloseMobile();
  };

  const goUsSub = (sub: UsSubTab) => {
    onSelectTab('us');
    onSelectUsSubTab(sub);
    if (isMobile) onCloseMobile();
  };

  return (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 pt-5 pb-4">
        <button
          type="button"
          onClick={() => goTab('today')}
          className="flex items-center gap-3 text-left cursor-pointer group"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 shadow-md shadow-indigo-500/25 group-hover:scale-105 transition">
            <SparkyMascot className="h-7 w-7" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-base font-bold leading-tight text-slate-900 dark:text-white truncate">
              Spark &amp; Grow
            </p>
            <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              Joyful Planner
            </p>
          </div>
        </button>
        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Scrollable Navigation */}
      <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-2 space-y-6">
        {/* Personal */}
        <div className="space-y-1">
          <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Personal
          </p>
          {PERSONAL_ITEMS.map(({ key, label, icon: Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => goTab(key)}
                className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Couple · Us */}
        <div className="space-y-1">
          <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Couple · Us
          </p>
          <button
            type="button"
            onClick={() => goTab('us')}
            className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-bold transition cursor-pointer ${
              activeTab === 'us'
                ? 'bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-600 text-white shadow-md shadow-pink-500/20'
                : 'text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/30'
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Heart className="h-4 w-4 shrink-0" />
              <span>Us</span>
            </span>
            {partner ? (
              <span
                className={`max-w-[100px] truncate rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  activeTab === 'us'
                    ? 'bg-white/25 text-white'
                    : 'bg-pink-100 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300'
                }`}
              >
                {partner.avatarEmoji} {partner.displayName.split(' ')[0]}
              </span>
            ) : (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  activeTab === 'us'
                    ? 'bg-white/25 text-white'
                    : 'bg-pink-100 dark:bg-pink-950/60 text-pink-600 dark:text-pink-300'
                }`}
              >
                Invite
              </span>
            )}
          </button>

          {partner && (
            <div className="ml-3 pl-2.5 border-l-2 border-slate-100 dark:border-slate-800 space-y-0.5 pt-1">
              {US_SUB_ITEMS.filter((it) => !it.faithOnly || showFaithFeatures).map(({ key, label, icon: Icon }) => {
                const subActive = activeTab === 'us' && usSubTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => goUsSub(key)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                      subActive
                        ? 'bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{label}</span>
                    </span>
                    {key === 'partner' && (
                      <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                        {grantedCount}/4
                      </span>
                    )}
                    {key === 'ask' && pendingAskCount > 0 && (
                      <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {pendingAskCount}
                      </span>
                    )}
                    {key === 'overview' && unreadLoveNotesCount > 0 && (
                      <span className="rounded-full bg-pink-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {unreadLoveNotesCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </nav>

      {/* Footer: Install + Profile + Utilities */}
      <div className="border-t border-slate-200/80 dark:border-slate-800 p-3 space-y-3">
        {canInstall && (
          <button
            type="button"
            onClick={onInstallClick}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-300 hover:bg-amber-200 px-3 py-2 text-xs font-extrabold text-indigo-950 shadow-sm transition cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Install App
          </button>
        )}

        {/* User profile + mini XP */}
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3 ring-1 ring-slate-200/70 dark:ring-slate-700/60 space-y-2">
          <div className="flex items-center gap-2.5">
            <UserAvatar
              url={userAvatarUrl}
              emoji={userAvatar}
              name={userName}
              className="h-9 w-9 rounded-full bg-white dark:bg-slate-900 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-700"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{userName}</p>
              <p className="truncate text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                Lv.{stats.level} · {getLevelTitle(stats.level)}
              </p>
            </div>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
              <Flame className="h-3 w-3" />
              {stats.streak}
            </span>
          </div>
          <div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="mt-1 text-right text-[10px] font-semibold text-slate-400">
              {stats.xp} / {nextXp} XP
            </p>
          </div>
        </div>

        {/* Utility buttons row */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => {
              onOpenReminders();
              if (isMobile) onCloseMobile();
            }}
            title="Reminders"
            aria-label="Reminders"
            className="relative flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
          >
            <Bell className="h-4 w-4" />
            {nudgeCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                {nudgeCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute sound' : 'Enable sound'}
            aria-label="Toggle sound"
            className="flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 opacity-60" />}
          </button>
          <button
            type="button"
            onClick={onToggleDark}
            title={darkMode ? 'Light mode' : 'Dark mode'}
            aria-label="Toggle theme"
            className="flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              if (isMobile) onCloseMobile();
            }}
            title="Settings"
            aria-label="Settings"
            className="flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>

        {/* Explicit Log out button */}
        <button
          type="button"
          onClick={() => {
            if (isMobile) onCloseMobile();
            onSignOut();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-950/30 dark:hover:text-rose-300 dark:hover:border-rose-900 transition cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Log out
        </button>
      </div>
    </div>
  );
}

export function AppSidebar(props: AppSidebarProps) {
  return (
    <>
      {/* Persistent Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-screen">
        <SidebarContent {...props} />
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      <AnimatePresence>
        {props.mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={props.onCloseMobile}
            className="fixed inset-0 z-50 flex lg:hidden bg-slate-950/50 backdrop-blur-sm"
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="w-72 max-w-[82vw] h-full shadow-2xl"
            >
              <SidebarContent {...props} isMobile />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

interface MobileTopBarProps {
  title: string;
  nudgeCount: number;
  darkMode: boolean;
  onOpenMenu: () => void;
  onOpenReminders: () => void;
  onToggleDark: () => void;
}

export function MobileTopBar({
  title,
  nudgeCount,
  darkMode,
  onOpenMenu,
  onOpenReminders,
  onToggleDark,
}: MobileTopBarProps) {
  return (
    <header className="sticky top-0 z-30 flex lg:hidden items-center justify-between border-b border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 px-3 py-2.5 backdrop-blur-lg">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="rounded-xl p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-fuchsia-600">
            <SparkyMascot className="h-5 w-5" />
          </div>
          <span className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
            {title}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onOpenReminders}
          aria-label="Reminders"
          className="relative rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Bell className="h-4 w-4" />
          {nudgeCount > 0 && (
            <span className="absolute right-1 top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
              {nudgeCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={onToggleDark}
          aria-label="Toggle theme"
          className="rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
