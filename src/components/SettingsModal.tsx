import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BellOff,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Heart,
  Loader2,
  LogOut,
  Send,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import {
  TASTE_QUESTIONS,
  getTasteSelections,
  toggleTasteSelection,
} from '../content/tasteQuestions';
import { uploadAvatarImage } from '../lib/avatarUpload';
import { needsIosHomeScreenInstall } from '../lib/push';
import type { NotificationPrefs } from '../lib/push';
import type { ThemeMode } from '../theme/ThemeProvider';
import { ThemeSwitcher } from '../theme/ThemeSwitcher';
import type { AccessGrantMap, AppSettings, PartnerProfile, ShareSection } from '../types';
import { PrivacyControlsCard } from './couple/PrivacyControlsCard';
import { UserAvatar } from './UserAvatar';

function listTimezones(current: string): string[] {
  try {
    const all = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone');
    if (all && all.length) return all.includes(current) ? all : [current, ...all];
  } catch {
    // ignore
  }
  return [current];
}

const PREF_TOGGLES: { key: keyof Pick<NotificationPrefs, 'taskReminders' | 'dailyCheckin' | 'coupleEvents' | 'dailyQuiz' | 'weeklyPlanner' | 'weeklyRecap'>; label: string }[] = [
  { key: 'taskReminders', label: 'Task & activity reminders' },
  { key: 'dailyCheckin', label: 'Evening daily check-in' },
  { key: 'coupleEvents', label: 'Love notes, cheers & questions' },
  { key: 'dailyQuiz', label: 'Daily couple quiz updates' },
  { key: 'weeklyPlanner', label: 'Weekly planner theme nights' },
  { key: 'weeklyRecap', label: 'Sunday weekly recap' },
];

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  canInstall: boolean;
  onInstallClick: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onThemeChange: (mode: ThemeMode) => void;
  onExportBackup: () => void;
  onDeleteAccount: () => Promise<{ error: string | null }>;
  onClose: () => void;
  partner?: PartnerProfile | null;
  myGrants?: AccessGrantMap;
  onToggleGrant?: (section: ShareSection) => void;
  pushSubscribed: boolean;
  pushBusy: boolean;
  pushFeedback: { ok: boolean; message: string } | null;
  permissionStatus: NotificationPermission | 'unsupported';
  notificationPrefs: NotificationPrefs;
  onEnablePush: () => void;
  onDisablePush: () => void;
  onTestPush: () => void;
  onUpdateNotificationPrefs: (patch: Partial<NotificationPrefs>) => void;
}

export function SettingsModal(props: SettingsModalProps) {
  const {
    open,
    settings,
    canInstall,
    onInstallClick,
    onUpdateSettings,
    onThemeChange,
    onExportBackup,
    onDeleteAccount,
    onClose,
    partner,
    myGrants,
    onToggleGrant,
    pushSubscribed,
    pushBusy,
    pushFeedback,
    permissionStatus,
    notificationPrefs,
    onEnablePush,
    onDisablePush,
    onTestPush,
    onUpdateNotificationPrefs,
  } = props;

  const { user, profile, updateProfile, signOut } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const currentName = profile?.display_name ?? settings.userName;
  const currentTz = profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const timezones = useMemo(() => listTimezones(currentTz), [currentTz]);
  const tastes = profile?.taste_preferences || {};

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [showTastes, setShowTastes] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const saveName = () => {
    if (nameDraft === null) return;
    const next = nameDraft.trim();
    setNameDraft(null);
    if (!next || next === currentName) return;
    onUpdateSettings({ userName: next });
    void updateProfile({ display_name: next });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;
    setAvatarError(null);
    setUploadingAvatar(true);
    const { url, error } = await uploadAvatarImage(user.id, file);
    setUploadingAvatar(false);
    e.target.value = '';
    if (error || !url) {
      setAvatarError(error || 'Upload failed.');
      return;
    }
    void updateProfile({ avatar_url: url });
  };

  const handleToggleTaste = (qId: string, value: string) => {
    const next = toggleTasteSelection(tastes, qId, value);
    void updateProfile({ taste_preferences: next });
  };

  const handleClose = () => {
    setConfirmDeleteOpen(false);
    setDeleteText('');
    setDeleteError(null);
    onClose();
  };

  const handleConfirmDelete = async () => {
    if (deleteText.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    setDeleteError(null);
    const res = await onDeleteAccount();
    setDeleting(false);
    if (res.error) {
      setDeleteError(res.error);
      return;
    }
    handleClose();
  };

  const faithEnabled = settings.showFaithFeatures ?? true;
  const needsIosInstall = needsIosHomeScreenInstall();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 p-6 shadow-2xl ring-1 ring-slate-200 dark:ring-slate-800 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Settings</h2>
              <button
                onClick={handleClose}
                aria-label="Close settings"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Profile Photo + Name */}
            <div className="flex items-center gap-4">
              <div className="relative">
                <UserAvatar
                  url={profile?.avatar_url}
                  emoji={profile?.avatar_emoji || '🌟'}
                  name={currentName}
                  className="h-16 w-16 rounded-full bg-violet-100 dark:bg-violet-950/60 ring-2 ring-violet-200 dark:ring-violet-800"
                  emojiClassName="text-3xl"
                />
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => fileRef.current?.click()}
                  aria-label="Change profile photo"
                  className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-white shadow ring-2 ring-white dark:ring-slate-900 hover:bg-indigo-500 cursor-pointer"
                >
                  {uploadingAvatar ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handlePhotoUpload(e)}
                  className="hidden"
                />
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">Your Name</label>
                <input
                  type="text"
                  value={nameDraft ?? currentName}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onBlur={saveName}
                  onKeyDown={(e) => e.key === 'Enter' && saveName()}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400"
                />
                {avatarError && <p className="text-[11px] font-semibold text-rose-500">{avatarError}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="settings-timezone" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Time Zone
                </label>
                <select
                  id="settings-timezone"
                  value={currentTz}
                  onChange={(e) => void updateProfile({ timezone: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  {timezones.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz.replaceAll('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Daily Check-in Time
                </label>
                <input
                  type="time"
                  value={settings.dailyNudgeTime}
                  onChange={(e) => onUpdateSettings({ dailyNudgeTime: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>
            </div>

            {/* Taste Profile Editor */}
            <div className="rounded-2xl bg-violet-50/70 dark:bg-violet-950/30 p-3.5 ring-1 ring-violet-200/70 dark:ring-violet-900/60 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowTastes((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-bold text-violet-900 dark:text-violet-200 cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-violet-500" />
                  My Taste &amp; Vibe Answers
                </span>
                {showTastes ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {showTastes && (
                <div className="space-y-3 pt-1">
                  {TASTE_QUESTIONS.map((q) => {
                    const selectedValues = getTasteSelections(tastes, q.id);
                    return (
                    <div key={q.id} className="space-y-1">
                      <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{q.title}</p>
                      <div className="flex flex-wrap gap-1">
                        {q.options.map((opt) => {
                          const active = selectedValues.includes(opt.value);
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              aria-pressed={active}
                              onClick={() => handleToggleTaste(q.id, opt.value)}
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition cursor-pointer ring-1 ${
                                active
                                  ? 'bg-violet-600 text-white ring-violet-500'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 ring-slate-200 dark:ring-slate-700'
                              }`}
                            >
                              {opt.emoji} {opt.label}
                              {active && <Check className="h-2.5 w-2.5" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Push Notifications & Quiet Hours */}
            <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 p-4 ring-1 ring-indigo-200/70 dark:ring-indigo-900/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-indigo-900 dark:text-indigo-200">
                  <Bell className="h-3.5 w-3.5" />
                  Push Notifications
                </p>
                <div className="flex gap-1.5">
                  {!pushSubscribed ? (
                    <button
                      type="button"
                      disabled={pushBusy || permissionStatus === 'unsupported' || needsIosInstall}
                      onClick={onEnablePush}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-50 cursor-pointer"
                    >
                      {pushBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                      Enable
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={pushBusy}
                        onClick={onTestPush}
                        className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-300 ring-1 ring-indigo-200 dark:ring-indigo-700 cursor-pointer"
                      >
                        <Send className="h-3 w-3" />
                        Test
                      </button>
                      <button
                        type="button"
                        disabled={pushBusy}
                        onClick={onDisablePush}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 px-2 py-1 text-[11px] font-bold text-rose-600 dark:text-rose-300 cursor-pointer"
                        aria-label="Disable push notifications"
                      >
                        <BellOff className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {needsIosInstall && (
                <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  On iPhone/iPad, tap Share → Add to Home Screen first to enable Web Push.
                </p>
              )}
              {pushFeedback && (
                <p className={`text-[11px] font-semibold ${pushFeedback.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-400'}`}>
                  {pushFeedback.message}
                </p>
              )}

              <div className="divide-y divide-indigo-100 dark:divide-indigo-900/50">
                {PREF_TOGGLES.map(({ key, label }) => {
                  const on = notificationPrefs[key];
                  return (
                    <div key={key} className="flex items-center justify-between py-2 text-[11px]">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{label}</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={on}
                        onClick={() => onUpdateNotificationPrefs({ [key]: !on })}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition cursor-pointer ${
                          on ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                            on ? 'translate-x-5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-0.5">
                    Quiet Hours Start
                  </label>
                  <input
                    type="time"
                    value={notificationPrefs.quietStart}
                    onChange={(e) => onUpdateNotificationPrefs({ quietStart: e.target.value })}
                    className="w-full rounded-lg border border-indigo-200/70 dark:border-indigo-800 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-0.5">
                    Quiet Hours End
                  </label>
                  <input
                    type="time"
                    value={notificationPrefs.quietEnd}
                    onChange={(e) => onUpdateNotificationPrefs({ quietEnd: e.target.value })}
                    className="w-full rounded-lg border border-indigo-200/70 dark:border-indigo-800 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>

            {/* Faith & Prayer toggle */}
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 p-3.5 ring-1 ring-amber-200/70 dark:ring-amber-900/60">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                  <Heart className="h-3.5 w-3.5 text-amber-500" />
                  Faith &amp; Prayer features
                </p>
                <p className="mt-0.5 text-[11px] text-amber-800/80 dark:text-amber-300/80">
                  Shows prayer prompts &amp; shared prayer points in the Us space.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={faithEnabled}
                aria-label="Toggle faith and prayer features"
                onClick={() => onUpdateSettings({ showFaithFeatures: !faithEnabled })}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
                  faithEnabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    faithEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Appearance</span>
              <ThemeSwitcher onModeChange={onThemeChange} />
            </div>

            {/* Couple Privacy Controls (when paired) */}
            {partner && myGrants && onToggleGrant && (
              <div className="rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/25 p-4 ring-1 ring-emerald-200/70 dark:ring-emerald-900/60 space-y-2.5">
                <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  Couple Privacy · Sharing with {partner.displayName}
                </p>
                <PrivacyControlsCard
                  partner={partner}
                  myGrants={myGrants}
                  onToggleGrant={onToggleGrant}
                  compact
                />
              </div>
            )}

            {/* Account Section */}
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4 ring-1 ring-slate-200/70 dark:ring-slate-700/60">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">Signed in as</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
              </div>
              <button
                onClick={() => {
                  handleClose();
                  void signOut();
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 ring-1 ring-slate-200 dark:ring-slate-700 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Log out
              </button>
            </div>

            {/* Install App Section */}
            <div className="rounded-2xl bg-violet-50 dark:bg-violet-950/40 p-4 ring-1 ring-violet-200/70 dark:ring-violet-800/60">
              <div className="flex items-center gap-2 text-xs font-bold text-violet-900 dark:text-violet-200">
                <Smartphone className="h-4 w-4" />
                Install Spark &amp; Grow on Your Device
              </div>
              <p className="mt-1 text-xs text-violet-700/80 dark:text-violet-300/80">
                {canInstall
                  ? 'Ready to install! Tap below to add Spark & Grow to your home screen or desktop.'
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

            {/* Export JSON */}
            <button
              onClick={onExportBackup}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export My Data (JSON)
            </button>

            {/* Danger Zone */}
            <div className="rounded-2xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/25 p-4 space-y-2.5">
              <p className="text-xs font-bold text-rose-700 dark:text-rose-300">Danger Zone</p>
              {!confirmDeleteOpen ? (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] text-rose-700/80 dark:text-rose-300/80">
                    Permanently delete your account and all synced planner data.
                  </p>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete account
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-rose-800 dark:text-rose-200">
                    This cannot be undone. Type <strong>DELETE</strong> to confirm.
                  </p>
                  <input
                    type="text"
                    value={deleteText}
                    onChange={(e) => setDeleteText(e.target.value)}
                    placeholder="DELETE"
                    className="w-full rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-400"
                  />
                  {deleteError && <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{deleteError}</p>}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={deleteText.trim().toUpperCase() !== 'DELETE' || deleting}
                      onClick={() => void handleConfirmDelete()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
                    >
                      {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Yes, permanently delete
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteOpen(false);
                        setDeleteText('');
                        setDeleteError(null);
                      }}
                      className="rounded-xl px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
