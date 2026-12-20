import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CalendarDays,
  CheckSquare,
  Heart,
  Loader2,
  Sparkles,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from './auth/AuthProvider';
import { AchievementsView } from './components/AchievementsView';
import { AppSidebar, MobileTopBar } from './components/AppSidebar';
import type { AppTabKey } from './components/AppSidebar';
import { CelebrationToast } from './components/CelebrationToast';
import { UsView } from './components/couple/UsView';
import { GoalsView } from './components/GoalsView';
import { RemindersPanel } from './components/RemindersPanel';
import { SettingsModal } from './components/SettingsModal';
import { SparkyHeader } from './components/SparkyHeader';
import { TodayView } from './components/TodayView';
import { WeeklyView } from './components/WeeklyView';
import { useCoupleEngagementStore } from './store/useCoupleEngagementStore';
import { useCoupleStore } from './store/useCoupleStore';
import { usePlannerStore } from './store/usePlannerStore';
import { useTheme } from './theme/ThemeProvider';
import type { ThemeMode } from './theme/ThemeProvider';
import type { CelebrationEvent, UsSubTab } from './types';
import { buildPersonalTipFromTastes } from './content/tasteQuestions';
import {
  DEFAULT_NOTIFICATION_PREFS,
  fetchNotificationPrefs,
  getExistingPushSubscription,
  saveNotificationPrefs,
  sendServerTestPush,
  subscribeDeviceToPush,
  unsubscribeDeviceFromPush,
} from './lib/push';
import type { NotificationPrefs } from './lib/push';
import { computePendingNudges } from './utils/notifications';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const VALID_TABS: AppTabKey[] = ['today', 'weekly', 'goals', 'achievements', 'us'];
const VALID_US_SUBS: UsSubTab[] = [
  'overview',
  'quiz',
  'ask',
  'topics',
  'planner',
  'prayer',
  'shared',
  'partner',
  'privacy',
];

const TAB_TITLES: Record<AppTabKey, string> = {
  today: 'Today',
  weekly: 'Weekly',
  goals: 'Goals',
  achievements: 'Achievements',
  us: 'Us · Couple Space',
};

const MOBILE_BOTTOM_TABS: { key: AppTabKey; label: string; icon: typeof CheckSquare }[] = [
  { key: 'today', label: 'Today', icon: CheckSquare },
  { key: 'weekly', label: 'Weekly', icon: CalendarDays },
  { key: 'goals', label: 'Goals', icon: Target },
  { key: 'achievements', label: 'Wins', icon: Trophy },
  { key: 'us', label: 'Us', icon: Heart },
];

export function App() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (() => {
    const t = searchParams.get('tab') as AppTabKey | null;
    return t && VALID_TABS.includes(t) ? t : 'today';
  })();
  const initialUsSub = (() => {
    const u = searchParams.get('us') as UsSubTab | null;
    return u && VALID_US_SUBS.includes(u) ? u : 'overview';
  })();

  const [activeTab, setActiveTabState] = useState<AppTabKey>(initialTab);
  const [usSubTab, setUsSubTabState] = useState<UsSubTab>(initialUsSub);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sharedCelebration, setSharedCelebration] = useState<CelebrationEvent | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [permStatus, setPermStatus] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const setActiveTab = useCallback(
    (tab: AppTabKey) => {
      setActiveTabState(tab);
      const next = new URLSearchParams(searchParams);
      if (tab === 'today') {
        next.delete('tab');
        next.delete('us');
      } else {
        next.set('tab', tab);
        if (tab !== 'us') next.delete('us');
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const setUsSubTab = useCallback(
    (sub: UsSubTab) => {
      setUsSubTabState(sub);
      const next = new URLSearchParams(searchParams);
      next.set('tab', 'us');
      if (sub === 'overview') next.delete('us');
      else next.set('us', sub);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const {
    state,
    loading,
    syncError,
    clearSyncError,
    celebration,
    dismissCelebration,
    pendingLocalImport,
    importingLocal,
    importLocalData,
    dismissLocalImport,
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
  } = usePlannerStore();

  const handleSharedCelebrate = useCallback((ev: CelebrationEvent) => {
    setSharedCelebration(ev);
  }, []);

  const coupleStore = useCoupleStore({
    soundEnabled: state.settings.soundEnabled,
    onCelebrate: handleSharedCelebrate,
  });

  const existingCoupleBadgeKeys = useMemo(
    () => new Set(coupleStore.sharedAchievements.map((a) => a.badgeKey).filter((k): k is string => Boolean(k))),
    [coupleStore.sharedAchievements]
  );

  const showFaithFeatures = state.settings.showFaithFeatures ?? true;

  const engagementStore = useCoupleEngagementStore({
    coupleId: coupleStore.couple?.id ?? null,
    partnerId: coupleStore.partner?.id ?? null,
    coupleStreak: coupleStore.couple?.streak ?? 0,
    existingBadgeKeys: existingCoupleBadgeKeys,
    soundEnabled: state.settings.soundEnabled,
    onCelebrate: handleSharedCelebrate,
    onCoupleActivity: coupleStore.bumpCoupleStreak,
    onBadgeAwarded: () => void coupleStore.reloadCouple(),
  });

  const { user, profile, updateProfile, deleteAccount, signOut } = useAuth();
  const { resolved: resolvedTheme, setMode: setThemeMode } = useTheme();
  const syncedThemeForUserRef = useRef<string | null>(null);

  // Real Web Push state
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS);

  useEffect(() => {
    let active = true;
    void getExistingPushSubscription().then((sub) => {
      if (active) setPushSubscribed(Boolean(sub));
    });
    if (user?.id) {
      void fetchNotificationPrefs(user.id).then((prefs) => {
        if (active) setNotificationPrefs(prefs);
      });
    }
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || !profile?.theme) return;
    if (syncedThemeForUserRef.current === user.id) return;
    syncedThemeForUserRef.current = user.id;
    setThemeMode(profile.theme);
  }, [user?.id, profile?.theme, setThemeMode]);

  const handleThemeChange = (mode: ThemeMode) => {
    setThemeMode(mode);
    void updateProfile({ theme: mode });
  };

  const handleToggleDark = () => {
    const next: ThemeMode = resolvedTheme === 'dark' ? 'light' : 'dark';
    handleThemeChange(next);
  };

  const userName = profile?.display_name || state.settings.userName;
  const userAvatar = profile?.avatar_emoji || '🌟';
  const userAvatarUrl = profile?.avatar_url ?? null;
  const myTastes = profile?.taste_preferences || {};
  const personalTip = useMemo(() => buildPersonalTipFromTastes(profile?.taste_preferences), [profile?.taste_preferences]);
  const isDark = resolvedTheme === 'dark';

  const headerSettings = {
    ...state.settings,
    userName,
    darkMode: isDark,
  };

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

  const handleEnablePush = async () => {
    if (!user?.id) return;
    setPushBusy(true);
    setPushFeedback(null);
    const res = await subscribeDeviceToPush(user.id);
    setPushBusy(false);
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermStatus(Notification.permission);
    }
    if (res.ok) {
      setPushSubscribed(true);
      updateSettings({ notificationsEnabled: true });
      setPushFeedback({ ok: true, message: 'Push enabled! Tap Test Push to verify.' });
    } else {
      setPushFeedback({ ok: false, message: res.error || 'Could not enable push.' });
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    setPushFeedback(null);
    const { error } = await unsubscribeDeviceFromPush();
    setPushBusy(false);
    if (error) {
      setPushFeedback({ ok: false, message: error });
    } else {
      setPushSubscribed(false);
      updateSettings({ notificationsEnabled: false });
      setPushFeedback({ ok: true, message: 'Push disabled on this device.' });
    }
  };

  const handleTestPush = async () => {
    setPushBusy(true);
    setPushFeedback(null);
    const res = await sendServerTestPush();
    setPushBusy(false);
    setPushFeedback(res);
  };

  const handleUpdateNotificationPrefs = (patch: Partial<NotificationPrefs>) => {
    if (!user?.id) return;
    setNotificationPrefs((prev) => ({ ...prev, ...patch }));
    void saveNotificationPrefs(user.id, patch);
  };

  const activeCelebration = sharedCelebration ?? celebration;
  const handleDismissCelebration = () => {
    if (sharedCelebration) setSharedCelebration(null);
    else dismissCelebration();
  };

  return (
    <div className="flex min-h-screen bg-[#FAF7FF] dark:bg-[#0F0D1F] transition-colors">
      {/* Proper App Shell Side Navigation Bar */}
      <AppSidebar
        activeTab={activeTab}
        usSubTab={usSubTab}
        onSelectTab={setActiveTab}
        onSelectUsSubTab={setUsSubTab}
        userName={userName}
        userAvatar={userAvatar}
        userAvatarUrl={userAvatarUrl}
        stats={state.stats}
        partner={coupleStore.partner}
        grantedCount={coupleStore.grantedCount}
        pendingAskCount={engagementStore.pendingAskCount}
        unreadLoveNotesCount={engagementStore.unreadLoveNotesCount}
        showFaithFeatures={showFaithFeatures}
        nudgeCount={nudges.length}
        soundEnabled={state.settings.soundEnabled}
        darkMode={isDark}
        canInstall={Boolean(installPrompt)}
        mobileOpen={drawerOpen}
        onCloseMobile={() => setDrawerOpen(false)}
        onInstallClick={() => void handleInstallClick()}
        onToggleSound={() => updateSettings({ soundEnabled: !state.settings.soundEnabled })}
        onToggleDark={handleToggleDark}
        onOpenReminders={() => setRemindersOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onSignOut={() => void signOut()}
      />

      {/* Right Main Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar
          title={TAB_TITLES[activeTab]}
          nudgeCount={nudges.length}
          darkMode={isDark}
          onOpenMenu={() => setDrawerOpen(true)}
          onOpenReminders={() => setRemindersOpen(true)}
          onToggleDark={handleToggleDark}
        />

        <div className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-24 md:pb-10 sm:px-6 sm:pt-6 space-y-5">
          {/* Personal hero header (hidden on Us tab, which renders the Couple Hero) */}
          {activeTab !== 'us' && (
            <>
              <SparkyHeader
                stats={state.stats}
                settings={headerSettings}
                nudgeCount={nudges.length}
                canInstall={Boolean(installPrompt)}
                onInstallClick={() => void handleInstallClick()}
                onToggleSound={() => updateSettings({ soundEnabled: !state.settings.soundEnabled })}
                onToggleDark={handleToggleDark}
                onOpenReminders={() => setRemindersOpen(true)}
                onOpenSettings={() => setSettingsOpen(true)}
              />
              {personalTip && (
                <p className="flex items-center gap-2 rounded-2xl bg-white/80 dark:bg-slate-900/70 px-4 py-2.5 text-xs font-semibold text-indigo-800 dark:text-indigo-200 ring-1 ring-indigo-100 dark:ring-indigo-900/50">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                  <span>{personalTip}</span>
                </p>
              )}
            </>
          )}

          {/* Sync error banner */}
          {syncError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-200 ring-1 ring-rose-200 dark:ring-rose-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="flex-1">{syncError}</span>
              <button
                type="button"
                onClick={clearSyncError}
                aria-label="Dismiss error"
                className="rounded-lg p-0.5 hover:bg-rose-100 dark:hover:bg-rose-900/60 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* One-time legacy local data import card */}
          {pendingLocalImport && activeTab !== 'us' && (
            <div className="rounded-2xl bg-gradient-to-r from-amber-50 to-violet-50 dark:from-amber-950/30 dark:to-violet-950/40 p-4 ring-1 ring-amber-200/80 dark:ring-violet-800/70 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-200/70 dark:bg-amber-900/50 text-amber-700 dark:text-amber-200">
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Bring your existing planner into your account?
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      We found saved local data on this device:{' '}
                      {[
                        pendingLocalImport.activities > 0 && `${pendingLocalImport.activities} activities`,
                        pendingLocalImport.tasks > 0 && `${pendingLocalImport.tasks} tasks`,
                        pendingLocalImport.goals > 0 && `${pendingLocalImport.goals} goals`,
                        pendingLocalImport.achievements > 0 && `${pendingLocalImport.achievements} wins`,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                      .
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={importingLocal}
                    onClick={() => void importLocalData()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-60 cursor-pointer"
                  >
                    {importingLocal && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Import my data
                  </button>
                  <button
                    type="button"
                    disabled={importingLocal}
                    onClick={() => void dismissLocalImport()}
                    className="rounded-xl bg-white/80 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 ring-1 ring-slate-200 dark:ring-slate-700 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-60 cursor-pointer"
                  >
                    Start fresh
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Main View Content */}
          {activeTab === 'us' ? (
            <AnimatePresence mode="wait">
              <motion.main
                key="us"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
              >
                <UsView
                  subTab={usSubTab}
                  onChangeSubTab={setUsSubTab}
                  currentUserId={user?.id ?? null}
                  myName={userName}
                  myAvatar={userAvatar}
                  myAvatarUrl={userAvatarUrl}
                  myTastes={myTastes}
                  couple={coupleStore.couple}
                  partner={coupleStore.partner}
                  pendingInvite={coupleStore.pendingInvite}
                  myGrants={coupleStore.myGrants}
                  partnerGrants={coupleStore.partnerGrants}
                  grantedCount={coupleStore.grantedCount}
                  sharedTasks={coupleStore.sharedTasks}
                  sharedGoals={coupleStore.sharedGoals}
                  sharedAchievements={coupleStore.sharedAchievements}
                  cheers={coupleStore.cheers}
                  partnerSpace={coupleStore.partnerSpace}
                  loading={coupleStore.loading}
                  partnerLoading={coupleStore.partnerLoading}
                  coupleError={coupleStore.coupleError || engagementStore.error}
                  onClearError={() => {
                    coupleStore.clearCoupleError();
                    engagementStore.clearError();
                  }}
                  onGenerateInvite={coupleStore.generateInvite}
                  onCancelInvite={coupleStore.cancelInvite}
                  onAcceptCode={coupleStore.acceptInviteCode}
                  onUnlink={coupleStore.unlink}
                  onUpdateCoupleInfo={coupleStore.updateCoupleInfo}
                  onToggleMyGrant={(s) => void coupleStore.toggleMyGrant(s)}
                  onAddSharedTask={coupleStore.addSharedTask}
                  onToggleSharedTask={coupleStore.toggleSharedTask}
                  onDeleteSharedTask={coupleStore.deleteSharedTask}
                  onAddSharedGoal={coupleStore.addSharedGoal}
                  onToggleSharedMilestone={coupleStore.toggleSharedMilestone}
                  onToggleSharedGoalComplete={coupleStore.toggleSharedGoalComplete}
                  onDeleteSharedGoal={coupleStore.deleteSharedGoal}
                  onAddSharedAchievement={coupleStore.addSharedAchievement}
                  onDeleteSharedAchievement={coupleStore.deleteSharedAchievement}
                  onSendCheer={coupleStore.sendCheer}
                  onDeleteCheer={coupleStore.deleteCheer}
                  showFaithFeatures={showFaithFeatures}
                  engagement={{
                    quizSubmissions: engagementStore.quizSubmissions,
                    partnerSubmittedToday: engagementStore.partnerSubmittedToday,
                    questionSets: engagementStore.questionSets,
                    topicLogs: engagementStore.topicLogs,
                    plannerDays: engagementStore.plannerDays,
                    prayerPoints: engagementStore.prayerPoints,
                    loveNotes: engagementStore.loveNotes,
                    pendingAskCount: engagementStore.pendingAskCount,
                    unreadLoveNotesCount: engagementStore.unreadLoveNotesCount,
                    weeklyRecap: engagementStore.weeklyRecap,
                    submitQuiz: engagementStore.submitQuiz,
                    sendQuestionSet: engagementStore.sendQuestionSet,
                    deleteQuestionSet: engagementStore.deleteQuestionSet,
                    answerQuestion: engagementStore.answerQuestion,
                    toggleQuestionMatch: engagementStore.toggleQuestionMatch,
                    saveTopicLog: engagementStore.saveTopicLog,
                    savePlannerDay: engagementStore.savePlannerDay,
                    addPrayerPoint: engagementStore.addPrayerPoint,
                    togglePrayerAnswered: engagementStore.togglePrayerAnswered,
                    deletePrayerPoint: engagementStore.deletePrayerPoint,
                    sendLoveNote: engagementStore.sendLoveNote,
                    markLoveNotesRead: engagementStore.markLoveNotesRead,
                    deleteLoveNote: engagementStore.deleteLoveNote,
                  }}
                />
              </motion.main>
            </AnimatePresence>
          ) : loading ? (
            <main className="flex flex-col items-center justify-center rounded-3xl bg-white/80 dark:bg-slate-900/80 py-20 ring-1 ring-slate-200/70 dark:ring-slate-800">
              <Loader2 className="h-7 w-7 animate-spin text-indigo-600 dark:text-indigo-400" />
              <p className="mt-3 text-sm font-semibold text-slate-500 dark:text-slate-400">
                Syncing your planner…
              </p>
            </main>
          ) : (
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
          )}
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar (phones) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 flex md:hidden items-center justify-around border-t border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-1.5 pt-2 backdrop-blur-lg"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        {MOBILE_BOTTOM_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition cursor-pointer ${
                active
                  ? tab.key === 'us'
                    ? 'text-pink-600 dark:text-pink-400'
                    : 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <CelebrationToast celebration={activeCelebration} onDismiss={handleDismissCelebration} />

      <RemindersPanel
        open={remindersOpen}
        nudges={nudges}
        pushSubscribed={pushSubscribed}
        pushBusy={pushBusy}
        pushFeedback={pushFeedback}
        permissionStatus={permStatus}
        onClose={() => setRemindersOpen(false)}
        onEnablePush={() => void handleEnablePush()}
        onDisablePush={() => void handleDisablePush()}
        onTestPush={() => void handleTestPush()}
        onNavigateTab={(tab) => setActiveTab(tab)}
      />

      <SettingsModal
        open={settingsOpen}
        settings={state.settings}
        canInstall={Boolean(installPrompt)}
        onInstallClick={() => void handleInstallClick()}
        onUpdateSettings={updateSettings}
        onThemeChange={handleThemeChange}
        onExportBackup={exportBackup}
        onDeleteAccount={deleteAccount}
        onClose={() => setSettingsOpen(false)}
        partner={coupleStore.partner}
        myGrants={coupleStore.myGrants}
        onToggleGrant={(s) => void coupleStore.toggleMyGrant(s)}
        pushSubscribed={pushSubscribed}
        pushBusy={pushBusy}
        pushFeedback={pushFeedback}
        permissionStatus={permStatus}
        notificationPrefs={notificationPrefs}
        onEnablePush={() => void handleEnablePush()}
        onDisablePush={() => void handleDisablePush()}
        onTestPush={() => void handleTestPush()}
        onUpdateNotificationPrefs={handleUpdateNotificationPrefs}
      />
    </div>
  );
}

export default App;
