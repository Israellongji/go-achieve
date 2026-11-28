import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, CheckSquare, Target, Trophy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AchievementsView } from './components/AchievementsView';
import { CelebrationToast } from './components/CelebrationToast';
import { GoalsView } from './components/GoalsView';
import { RemindersPanel } from './components/RemindersPanel';
import { SettingsModal } from './components/SettingsModal';
import { SparkyHeader } from './components/SparkyHeader';
import { TodayView } from './components/TodayView';
import { WeeklyView } from './components/WeeklyView';
import { usePlannerStore } from './store/usePlannerStore';
import { playGentleNudgeSound } from './utils/audio';
import {
  computePendingNudges,
  requestNotificationPermission,
  sendAppNotification,
} from './utils/notifications';

type TabKey = 'today' | 'weekly' | 'goals' | 'achievements';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const TABS: { key: TabKey; label: string; icon: typeof CheckSquare }[] = [
  { key: 'today', label: 'Today', icon: CheckSquare },
  { key: 'weekly', label: 'Weekly', icon: CalendarDays },
  { key: 'goals', label: 'Goals', icon: Target },
  { key: 'achievements', label: 'Achievements', icon: Trophy },
];

export function App() {
  const {
    state,
    celebration,
    dismissCelebration,
    addActivity,
    toggleActivity,
    deleteActivity,
    addTask,
    toggleTask,
    deleteTask,
    addGoal,
    toggleGoalMilestone,
    toggleGoalComplete,
    deleteGoal,
    addAchievement,
    deleteAchievement,
    updateSettings,
    exportBackup,
    importBackup,
    resetAllData,
  } = usePlannerStore();

  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [permStatus, setPermStatus] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const sentNudgeIdsRef = useRef<Set<string>>(new Set());

  // Listen for PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const nudges = useMemo(() => computePendingNudges(state), [state]);

  // Background reminder loop while app is open
  useEffect(() => {
    if (!state.settings.notificationsEnabled || permStatus !== 'granted') return;

    const checkAndNotify = () => {
      const currentNudges = computePendingNudges(state);
      for (const n of currentNudges) {
        if (!sentNudgeIdsRef.current.has(n.id)) {
          sentNudgeIdsRef.current.add(n.id);
          sendAppNotification(n.title, n.message, n.id);
          playGentleNudgeSound(state.settings.soundEnabled);
          break; // Send at most 1 notification per check tick to stay gentle
        }
      }
    };

    checkAndNotify();
    const id = setInterval(checkAndNotify, 30_000);
    return () => clearInterval(id);
  }, [state, permStatus]);

  const handleEnableNotifications = async () => {
    const res = await requestNotificationPermission();
    setPermStatus(res);
    if (res === 'granted') {
      updateSettings({ notificationsEnabled: true });
      sendAppNotification(
        'Spark & Grow Reminders Enabled!',
        'I will gently remind you whenever a task or goal needs your attention.'
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7FF] dark:bg-[#0F0D1F] pb-24 sm:pb-10 transition-colors">
      <div className="mx-auto max-w-5xl px-4 pt-4 sm:px-6 sm:pt-6 space-y-6">
        <SparkyHeader
          stats={state.stats}
          settings={state.settings}
          nudgeCount={nudges.length}
          canInstall={Boolean(installPrompt)}
          onInstallClick={handleInstallClick}
          onToggleSound={() => updateSettings({ soundEnabled: !state.settings.soundEnabled })}
          onToggleDark={() => updateSettings({ darkMode: !state.settings.darkMode })}
          onOpenReminders={() => setRemindersOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {/* Desktop Pill Navigation */}
        <nav className="hidden sm:flex items-center gap-2 rounded-2xl bg-white dark:bg-slate-900 p-1.5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`relative flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="activeTabPill"
                    transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Main Content */}
        <AnimatePresence mode="wait">
          <motion.main
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.18 }}
          >
            {activeTab === 'today' && (
              <TodayView
                activities={state.activities}
                tasks={state.tasks}
                onAddActivity={addActivity}
                onToggleActivity={toggleActivity}
                onDeleteActivity={deleteActivity}
                onAddTask={addTask}
                onToggleTask={toggleTask}
                onDeleteTask={deleteTask}
              />
            )}
            {activeTab === 'weekly' && (
              <WeeklyView
                tasks={state.tasks}
                onAddTask={addTask}
                onToggleTask={toggleTask}
                onDeleteTask={deleteTask}
              />
            )}
            {activeTab === 'goals' && (
              <GoalsView
                goals={state.goals}
                onAddGoal={addGoal}
                onToggleMilestone={toggleGoalMilestone}
                onToggleGoalComplete={toggleGoalComplete}
                onDeleteGoal={deleteGoal}
              />
            )}
            {activeTab === 'achievements' && (
              <AchievementsView
                achievements={state.achievements}
                onAddAchievement={addAchievement}
                onDeleteAchievement={deleteAchievement}
              />
            )}
          </motion.main>
        </AnimatePresence>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed bottom-0 inset-x-0 z-40 flex sm:hidden items-center justify-around border-t border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 px-2 py-2 backdrop-blur-lg">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                active
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <CelebrationToast celebration={celebration} onDismiss={dismissCelebration} />

      <RemindersPanel
        open={remindersOpen}
        nudges={nudges}
        notificationsEnabled={state.settings.notificationsEnabled}
        permissionStatus={permStatus}
        onClose={() => setRemindersOpen(false)}
        onEnableNotifications={handleEnableNotifications}
        onTestNotification={() =>
          sendAppNotification(
            'Sparky Check-in!',
            'Notifications are working! Keep crushing your goals today!'
          )
        }
        onNavigateTab={(tab) => setActiveTab(tab)}
      />

      <SettingsModal
        open={settingsOpen}
        settings={state.settings}
        canInstall={Boolean(installPrompt)}
        onInstallClick={handleInstallClick}
        onUpdateSettings={updateSettings}
        onExportBackup={exportBackup}
        onImportBackup={importBackup}
        onResetAll={resetAllData}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

export default App;
