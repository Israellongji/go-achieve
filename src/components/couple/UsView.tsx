import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CalendarHeart,
  Check,
  CheckSquare,
  Eye,
  Flame,
  HandHeart,
  Heart,
  HelpCircle,
  LayoutDashboard,
  Loader2,
  MessageCircleHeart,
  MessageSquareHeart,
  Pencil,
  Plus,
  ShieldCheck,
  Target,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { CATEGORY_META } from '../../constants';
import type { TastePreferences } from '../../content/tasteQuestions';
import type {
  AccessGrantMap,
  AchievementEntry,
  AchievementSize,
  Category,
  CheerItem,
  CheerTargetType,
  CoupleInfo,
  CoupleInvite,
  CouplePlannerDay,
  CoupleWeeklyRecap,
  DailyQuizSubmission,
  GoalItem,
  LoveNote,
  PartnerProfile,
  PartnerSpaceData,
  PrayerPoint,
  Priority,
  QuestionSet,
  ShareSection,
  TaskItem,
  TaskScope,
  TopicLog,
  UsSubTab,
} from '../../types';
import { getTodayStr } from '../../utils/notifications';
import { AskEachOtherView } from './AskEachOtherView';
import { CheerBar } from './CheerBar';
import { CoupleOverview } from './CoupleOverview';
import { CouplePairingCard } from './CouplePairingCard';
import { CoupleWeeklyPlannerView } from './CoupleWeeklyPlannerView';
import { DailyQuizView } from './DailyQuizView';
import { DailyTopicView } from './DailyTopicView';
import { PartnerSpaceView } from './PartnerSpaceView';
import { PrayerReflectionView } from './PrayerReflectionView';
import { PrivacyControlsCard } from './PrivacyControlsCard';
import { UserAvatar } from '../UserAvatar';

const COUPLE_ENCOURAGEMENTS = [
  'Small acts of kindness build the strongest teams.',
  'Celebrate each other’s progress — big or tiny!',
  'You don’t have to do everything alone. You have each other.',
  'Pray, laugh, plan, and cheer — one joyful day at a time.',
  'A thankful heart turns ordinary days into memories.',
  'Every goal you chase together brings you closer.',
  'Rooting for your spouse is a superpower.',
];

function getDailyEncouragement(): string {
  const dayIdx = Math.floor(Date.now() / 86_400_000) % COUPLE_ENCOURAGEMENTS.length;
  return COUPLE_ENCOURAGEMENTS[dayIdx];
}

function daysUntilNextAnniversary(dateStr: string): number {
  const [, m, d] = dateStr.split('-').map(Number);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(today.getFullYear(), m - 1, d);
  if (next < today) next = new Date(today.getFullYear() + 1, m - 1, d);
  return Math.round((next.getTime() - today.getTime()) / 86_400_000);
}

interface UsViewProps {
  subTab: UsSubTab;
  onChangeSubTab: (sub: UsSubTab) => void;
  currentUserId: string | null;
  myName: string;
  myAvatar: string;
  myAvatarUrl?: string | null;
  myTastes?: TastePreferences;
  couple: CoupleInfo | null;
  partner: PartnerProfile | null;
  pendingInvite: CoupleInvite | null;
  myGrants: AccessGrantMap;
  partnerGrants: AccessGrantMap;
  grantedCount: number;
  sharedTasks: TaskItem[];
  sharedGoals: GoalItem[];
  sharedAchievements: AchievementEntry[];
  cheers: CheerItem[];
  partnerSpace: PartnerSpaceData;
  loading: boolean;
  partnerLoading: boolean;
  coupleError: string | null;
  onClearError: () => void;
  onGenerateInvite: () => Promise<{ error: string | null }>;
  onCancelInvite: () => Promise<void>;
  onAcceptCode: (code: string) => Promise<{ error: string | null }>;
  onUnlink: () => Promise<{ error: string | null }>;
  onUpdateCoupleInfo: (patch: { name?: string | null; anniversaryDate?: string | null }) => Promise<void>;
  onToggleMyGrant: (section: ShareSection) => void;
  onAddSharedTask: (input: Omit<TaskItem, 'id' | 'completed' | 'xpReward'>) => void;
  onToggleSharedTask: (id: string) => void;
  onDeleteSharedTask: (id: string) => void;
  onAddSharedGoal: (input: {
    title: string;
    description?: string;
    category: Category;
    timeframe: 'short-term' | 'long-term';
    targetDate: string;
    milestoneTitles: string[];
  }) => void;
  onToggleSharedMilestone: (goalId: string, milestoneId: string) => void;
  onToggleSharedGoalComplete: (goalId: string) => void;
  onDeleteSharedGoal: (id: string) => void;
  onAddSharedAchievement: (input: {
    title: string;
    description: string;
    size: AchievementSize;
    category: Category;
    icon: string;
  }) => void;
  onDeleteSharedAchievement: (id: string) => void;
  onSendCheer: (targetType: CheerTargetType, targetId: string, emoji: string, message?: string) => void;
  onDeleteCheer: (id: string) => void;
  // Engagement (Checkpoint 4)
  showFaithFeatures: boolean;
  engagement: {
    quizSubmissions: DailyQuizSubmission[];
    partnerSubmittedToday: boolean;
    questionSets: QuestionSet[];
    topicLogs: TopicLog[];
    plannerDays: CouplePlannerDay[];
    prayerPoints: PrayerPoint[];
    loveNotes: LoveNote[];
    pendingAskCount: number;
    unreadLoveNotesCount: number;
    weeklyRecap: CoupleWeeklyRecap;
    submitQuiz: (quizDate: string, answers: Record<string, number>) => Promise<{ error: string | null }>;
    sendQuestionSet: (
      title: string,
      items: { prompt: string; authorAnswer: string }[]
    ) => Promise<{ error: string | null }>;
    deleteQuestionSet: (setId: string) => Promise<void>;
    answerQuestion: (
      setId: string,
      itemId: string,
      answer: string
    ) => Promise<{
      data: { authorAnswer: string; isMatch: boolean; answeredAt: string; setCompleted: boolean } | null;
      error: string | null;
    }>;
    toggleQuestionMatch: (setId: string, itemId: string, isMatch: boolean) => Promise<void>;
    saveTopicLog: (entry: {
      topicDate: string;
      topicId: string;
      topicPrompt: string;
      discussed: boolean;
      sharedNote?: string;
    }) => Promise<void>;
    savePlannerDay: (day: CouplePlannerDay) => Promise<void>;
    addPrayerPoint: (title: string, notes?: string) => Promise<void>;
    togglePrayerAnswered: (id: string, answered: boolean, answeredNote?: string) => Promise<void>;
    deletePrayerPoint: (id: string) => Promise<void>;
    sendLoveNote: (emoji: string, message: string) => Promise<void>;
    markLoveNotesRead: () => Promise<void>;
    deleteLoveNote: (id: string) => Promise<void>;
  };
}

export function UsView(props: UsViewProps) {
  const {
    subTab,
    onChangeSubTab,
    currentUserId,
    myName,
    myAvatar,
    myAvatarUrl,
    myTastes,
    couple,
    partner,
    pendingInvite,
    myGrants,
    partnerGrants,
    grantedCount,
    sharedTasks,
    sharedGoals,
    sharedAchievements,
    cheers,
    partnerSpace,
    loading,
    partnerLoading,
    coupleError,
    onClearError,
    showFaithFeatures,
    engagement,
  } = props;

  // Inline edit state for couple nickname + anniversary
  const [editingInfo, setEditingInfo] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [annivDraft, setAnnivDraft] = useState('');

  // Quick-add forms for Shared Space
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [gTitle, setGTitle] = useState('');
  const [gDesc, setGDesc] = useState('');
  const [gCat, setGCat] = useState<Category>('personal');
  const [gFrame, setGFrame] = useState<'short-term' | 'long-term'>('short-term');
  const [gTarget, setGTarget] = useState(getTodayStr());
  const [gMilestones, setGMilestones] = useState('');

  const [tTitle, setTTitle] = useState('');
  const [tScope, setTScope] = useState<TaskScope>('weekly');
  const [tPriority, setTPriority] = useState<Priority>('medium');

  const [wTitle, setWTitle] = useState('');
  const [wIcon, setWIcon] = useState('💞');

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl bg-white/80 dark:bg-slate-900/80 py-20 ring-1 ring-slate-200/70 dark:ring-slate-800">
        <Loader2 className="h-7 w-7 animate-spin text-pink-500" />
        <p className="mt-3 text-sm font-semibold text-slate-500 dark:text-slate-400">Loading your couple space…</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {coupleError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-200 ring-1 ring-rose-200 dark:ring-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{coupleError}</span>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Dismiss error"
            className="rounded-lg p-0.5 hover:bg-rose-100 dark:hover:bg-rose-900/60 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {!couple || !partner ? (
        <CouplePairingCard
          pendingInvite={pendingInvite}
          onGenerateInvite={props.onGenerateInvite}
          onCancelInvite={props.onCancelInvite}
          onAcceptCode={props.onAcceptCode}
        />
      ) : (
        <>
          {/* Couple Hero Banner */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-rose-500 via-fuchsia-600 to-violet-600 p-5 sm:p-6 text-white shadow-xl shadow-pink-500/20">
            <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/15 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-12 left-1/4 h-36 w-36 rounded-full bg-amber-300/20 blur-2xl" />

            <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <div className="flex -space-x-3">
                  <UserAvatar
                    url={myAvatarUrl}
                    emoji={myAvatar}
                    name={myName}
                    className="h-12 w-12 rounded-full bg-white/25 ring-2 ring-white/80 backdrop-blur"
                    emojiClassName="text-2xl"
                  />
                  <UserAvatar
                    url={partner.avatarUrl}
                    emoji={partner.avatarEmoji}
                    name={partner.displayName}
                    className="h-12 w-12 rounded-full bg-white/25 ring-2 ring-white/80 backdrop-blur"
                    emojiClassName="text-2xl"
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-bold">
                      {couple.name || `${myName.split(' ')[0]} & ${partner.displayName.split(' ')[0]}`}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(couple.name || '');
                        setAnnivDraft(couple.anniversaryDate || '');
                        setEditingInfo((v) => !v);
                      }}
                      aria-label="Edit couple name and anniversary"
                      className="rounded-lg bg-white/15 p-1 hover:bg-white/25 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-0.5 text-xs text-pink-50/90 flex items-center gap-1.5">
                    <Heart className="h-3.5 w-3.5 fill-amber-200 text-amber-200 shrink-0" />
                    <span>{getDailyEncouragement()}</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-300/25 px-3 py-1 text-xs font-bold text-amber-100 ring-1 ring-amber-200/40">
                  <Flame className="h-3.5 w-3.5 text-amber-300" />
                  {couple.streak}d team streak
                </span>
                {couple.anniversaryDate && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-xs font-bold text-white ring-1 ring-white/30">
                    <CalendarHeart className="h-3.5 w-3.5" />
                    {daysUntilNextAnniversary(couple.anniversaryDate) === 0
                      ? 'Happy Anniversary! 🎉'
                      : `${daysUntilNextAnniversary(couple.anniversaryDate)}d to anniversary`}
                  </span>
                )}
              </div>
            </div>

            <AnimatePresence>
              {editingInfo && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void props.onUpdateCoupleInfo({
                      name: nameDraft.trim() || null,
                      anniversaryDate: annivDraft || null,
                    });
                    setEditingInfo(false);
                  }}
                  className="relative z-10 mt-4 flex flex-wrap items-end gap-2.5 overflow-hidden rounded-2xl bg-white/15 p-3.5 backdrop-blur-md"
                >
                  <div className="flex-1 min-w-[150px]">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-pink-100 mb-1">
                      Couple Name
                    </label>
                    <input
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      placeholder={`${myName.split(' ')[0]} & ${partner.displayName.split(' ')[0]}`}
                      className="w-full rounded-xl bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-900 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-pink-100 mb-1">
                      Anniversary
                    </label>
                    <input
                      type="date"
                      value={annivDraft}
                      onChange={(e) => setAnnivDraft(e.target.value)}
                      className="rounded-xl bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-900 outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-xl bg-amber-300 px-3.5 py-1.5 text-xs font-extrabold text-indigo-950 hover:bg-amber-200 cursor-pointer"
                  >
                    Save
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </div>

          {/* Scrollable Sub-tab pills (mirrors sidebar on smaller screens) */}
          <div className="flex gap-1.5 overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 p-1.5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800">
            {[
              { key: 'overview' as UsSubTab, label: 'Overview', icon: LayoutDashboard, badge: engagement.unreadLoveNotesCount > 0 ? String(engagement.unreadLoveNotesCount) : undefined },
              { key: 'quiz' as UsSubTab, label: 'Daily Quiz', icon: HelpCircle },
              { key: 'ask' as UsSubTab, label: 'Ask', icon: MessageSquareHeart, badge: engagement.pendingAskCount > 0 ? String(engagement.pendingAskCount) : undefined },
              { key: 'topics' as UsSubTab, label: 'Topic', icon: MessageCircleHeart },
              { key: 'planner' as UsSubTab, label: 'Planner', icon: CalendarHeart },
              ...(showFaithFeatures ? [{ key: 'prayer' as UsSubTab, label: 'Prayer', icon: HandHeart }] : []),
              { key: 'shared' as UsSubTab, label: 'Shared', icon: Users },
              { key: 'partner' as UsSubTab, label: partner.displayName.split(' ')[0], icon: Eye, badge: `${grantedCount}/4` },
              { key: 'privacy' as UsSubTab, label: 'Privacy', icon: ShieldCheck },
            ].map(({ key, label, icon: Icon, badge }) => {
              const active = subTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onChangeSubTab(key)}
                  className={`flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-rose-500 to-fuchsia-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                  {badge && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        active
                          ? 'bg-white/25 text-white'
                          : key === 'ask' || key === 'overview'
                            ? 'bg-rose-500 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Sub-tab contents */}
          {subTab === 'overview' && (
            <CoupleOverview
              coupleId={couple.id}
              currentUserId={currentUserId}
              myTastes={myTastes}
              partner={partner}
              showFaithFeatures={showFaithFeatures}
              quizSubmissions={engagement.quizSubmissions}
              partnerSubmittedToday={engagement.partnerSubmittedToday}
              pendingAskCount={engagement.pendingAskCount}
              topicLogs={engagement.topicLogs}
              plannerDays={engagement.plannerDays}
              loveNotes={engagement.loveNotes}
              unreadLoveNotesCount={engagement.unreadLoveNotesCount}
              weeklyRecap={engagement.weeklyRecap}
              onNavigateSub={onChangeSubTab}
              onSendLoveNote={engagement.sendLoveNote}
              onMarkNotesRead={engagement.markLoveNotesRead}
              onDeleteLoveNote={engagement.deleteLoveNote}
            />
          )}

          {subTab === 'quiz' && (
            <DailyQuizView
              coupleId={couple.id}
              currentUserId={currentUserId}
              partner={partner}
              quizSubmissions={engagement.quizSubmissions}
              partnerSubmittedToday={engagement.partnerSubmittedToday}
              onSubmitQuiz={engagement.submitQuiz}
            />
          )}

          {subTab === 'ask' && (
            <AskEachOtherView
              currentUserId={currentUserId}
              myTastes={myTastes}
              partner={partner}
              questionSets={engagement.questionSets}
              onSendQuestionSet={engagement.sendQuestionSet}
              onDeleteQuestionSet={engagement.deleteQuestionSet}
              onAnswerQuestion={engagement.answerQuestion}
              onToggleMatch={engagement.toggleQuestionMatch}
            />
          )}

          {subTab === 'topics' && (
            <DailyTopicView
              coupleId={couple.id}
              topicLogs={engagement.topicLogs}
              onSaveTopicLog={engagement.saveTopicLog}
            />
          )}

          {subTab === 'planner' && (
            <CoupleWeeklyPlannerView
              coupleId={couple.id}
              plannerDays={engagement.plannerDays}
              showFaithFeatures={showFaithFeatures}
              onSaveDay={engagement.savePlannerDay}
              onOpenPrayer={() => onChangeSubTab('prayer')}
            />
          )}

          {subTab === 'prayer' && showFaithFeatures && (
            <PrayerReflectionView
              coupleId={couple.id}
              prayerPoints={engagement.prayerPoints}
              onAddPrayerPoint={engagement.addPrayerPoint}
              onTogglePrayerAnswered={engagement.togglePrayerAnswered}
              onDeletePrayerPoint={engagement.deletePrayerPoint}
            />
          )}

          {subTab === 'shared' && (
            <div className="space-y-6">
              {/* Shared Goals */}
              <section className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink-100 dark:bg-pink-950/60 text-pink-600 dark:text-pink-300">
                      <Target className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Shared Goals
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Either of you can add goals, tick milestones, and celebrate!
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowGoalForm((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-rose-500 to-fuchsia-600 px-3 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add goal
                  </button>
                </div>

                <AnimatePresence>
                  {showGoalForm && (
                    <motion.form
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!gTitle.trim()) return;
                        props.onAddSharedGoal({
                          title: gTitle.trim(),
                          description: gDesc.trim() || undefined,
                          category: gCat,
                          timeframe: gFrame,
                          targetDate: gTarget,
                          milestoneTitles: gMilestones.split('\n'),
                        });
                        setGTitle('');
                        setGDesc('');
                        setGMilestones('');
                        setShowGoalForm(false);
                      }}
                      className="overflow-hidden rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 space-y-3 ring-1 ring-slate-200/70 dark:ring-slate-700"
                    >
                      <input
                        type="text"
                        required
                        value={gTitle}
                        onChange={(e) => setGTitle(e.target.value)}
                        placeholder="Our shared goal (e.g. Save for anniversary trip)"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-pink-400"
                      />
                      <input
                        type="text"
                        value={gDesc}
                        onChange={(e) => setGDesc(e.target.value)}
                        placeholder="Short description (optional)"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={gCat}
                          onChange={(e) => setGCat(e.target.value as Category)}
                          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                        >
                          {Object.entries(CATEGORY_META).map(([k, m]) => (
                            <option key={k} value={k}>
                              {m.emoji} {m.label}
                            </option>
                          ))}
                        </select>
                        <select
                          value={gFrame}
                          onChange={(e) => setGFrame(e.target.value as 'short-term' | 'long-term')}
                          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                        >
                          <option value="short-term">Short-term</option>
                          <option value="long-term">Long-term</option>
                        </select>
                        <input
                          type="date"
                          value={gTarget}
                          onChange={(e) => setGTarget(e.target.value)}
                          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={gMilestones}
                        onChange={(e) => setGMilestones(e.target.value)}
                        placeholder="Milestones (one per line, optional)"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowGoalForm(false)}
                          className="rounded-xl px-3 py-1.5 text-xs font-bold text-slate-500 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="rounded-xl bg-pink-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-pink-500 cursor-pointer"
                        >
                          Save goal
                        </button>
                      </div>
                    </motion.form>
                  )}
                </AnimatePresence>

                {sharedGoals.length === 0 ? (
                  <p className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 p-5 text-center text-xs font-semibold text-slate-400">
                    No shared goals yet — add your first dream together!
                  </p>
                ) : (
                  <div className="space-y-3">
                    {sharedGoals.map((goal) => {
                      const cat = CATEGORY_META[goal.category];
                      const doneMs = goal.milestones.filter((m) => m.completed).length;
                      const pct = goal.milestones.length
                        ? Math.round((doneMs / goal.milestones.length) * 100)
                        : goal.completed
                          ? 100
                          : 0;
                      return (
                        <div
                          key={goal.id}
                          className="rounded-2xl bg-slate-50/70 dark:bg-slate-800/50 p-4 ring-1 ring-slate-200/70 dark:ring-slate-700/70 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <button
                                type="button"
                                onClick={() => props.onToggleSharedGoalComplete(goal.id)}
                                aria-label="Toggle goal complete"
                                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition cursor-pointer ${
                                  goal.completed
                                    ? 'bg-emerald-500 text-white'
                                    : 'bg-white dark:bg-slate-900 ring-1 ring-slate-300 dark:ring-slate-600 hover:ring-pink-400'
                                }`}
                              >
                                {goal.completed && <Check className="h-3.5 w-3.5" />}
                              </button>
                              <div className="min-w-0">
                                <p
                                  className={`text-sm font-bold ${
                                    goal.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                                  }`}
                                >
                                  {goal.title}
                                </p>
                                {goal.description && (
                                  <p className="text-xs text-slate-500 dark:text-slate-400">{goal.description}</p>
                                )}
                                <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
                                  {cat.emoji} {cat.label} · {goal.targetDate}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => props.onDeleteSharedGoal(goal.id)}
                              aria-label="Delete shared goal"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          {goal.milestones.length > 0 && (
                            <div className="space-y-1.5 pl-8">
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-rose-500 to-violet-500 transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <div className="space-y-1">
                                {goal.milestones.map((ms) => (
                                  <button
                                    key={ms.id}
                                    type="button"
                                    onClick={() => props.onToggleSharedMilestone(goal.id, ms.id)}
                                    className="flex w-full items-center gap-2 text-left text-xs cursor-pointer"
                                  >
                                    <span
                                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded ${
                                        ms.completed
                                          ? 'bg-emerald-500 text-white'
                                          : 'bg-white dark:bg-slate-900 ring-1 ring-slate-300 dark:ring-slate-600'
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
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="pl-8">
                            <CheerBar
                              targetType="goal"
                              targetId={goal.id}
                              cheers={cheers}
                              currentUserId={currentUserId}
                              partnerName={partner.displayName}
                              onSendCheer={props.onSendCheer}
                              onDeleteCheer={props.onDeleteCheer}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Shared Tasks */}
              <section className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300">
                    <CheckSquare className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Shared Tasks
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Errands, date prep, or fun team to-dos synced live.
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!tTitle.trim()) return;
                    props.onAddSharedTask({
                      title: tTitle.trim(),
                      scope: tScope,
                      dueDate: getTodayStr(),
                      priority: tPriority,
                      category: 'personal',
                    });
                    setTTitle('');
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <input
                    type="text"
                    value={tTitle}
                    onChange={(e) => setTTitle(e.target.value)}
                    placeholder="Add a shared task…"
                    className="flex-1 min-w-[160px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400"
                  />
                  <select
                    value={tScope}
                    onChange={(e) => setTScope(e.target.value as TaskScope)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <option value="daily">Today</option>
                    <option value="weekly">This week</option>
                  </select>
                  <select
                    value={tPriority}
                    onChange={(e) => setTPriority(e.target.value as Priority)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-500 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </form>

                {sharedTasks.length === 0 ? (
                  <p className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 p-5 text-center text-xs font-semibold text-slate-400">
                    Nothing on your team list yet!
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {sharedTasks.map((task) => (
                      <div
                        key={task.id}
                        className="rounded-2xl bg-slate-50/70 dark:bg-slate-800/50 p-3.5 ring-1 ring-slate-200/70 dark:ring-slate-700/70"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => props.onToggleSharedTask(task.id)}
                            className="flex items-start gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <span
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${
                                task.completed
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-white dark:bg-slate-900 ring-1 ring-slate-300 dark:ring-slate-600'
                              }`}
                            >
                              {task.completed && <Check className="h-3 w-3" />}
                            </span>
                            <div className="min-w-0">
                              <p
                                className={`text-sm font-bold ${
                                  task.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {task.title}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {task.scope} · {task.priority} priority
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => props.onDeleteSharedTask(task.id)}
                            aria-label="Delete shared task"
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="pl-7">
                          <CheerBar
                            targetType="task"
                            targetId={task.id}
                            cheers={cheers}
                            currentUserId={currentUserId}
                            partnerName={partner.displayName}
                            onSendCheer={props.onSendCheer}
                            onDeleteCheer={props.onDeleteCheer}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Shared Wins */}
              <section className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300">
                    <Trophy className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Couple Wins &amp; Badges
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Log moments worth remembering together.
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!wTitle.trim()) return;
                    props.onAddSharedAchievement({
                      title: wTitle.trim(),
                      description: 'Celebrated together in Spark & Grow!',
                      size: 'small',
                      category: 'personal',
                      icon: wIcon,
                    });
                    setWTitle('');
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <select
                    value={wIcon}
                    onChange={(e) => setWIcon(e.target.value)}
                    aria-label="Win icon"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-base"
                  >
                    {['💞', '🎉', '🏆', '🙏', '✨', '🥂', '❤️', '🔥'].map((em) => (
                      <option key={em} value={em}>
                        {em}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={wTitle}
                    onChange={(e) => setWTitle(e.target.value)}
                    placeholder="Celebrate a win together…"
                    className="flex-1 min-w-[160px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-400"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-400 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Log win
                  </button>
                </form>

                {sharedAchievements.length === 0 ? (
                  <p className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 p-5 text-center text-xs font-semibold text-slate-400">
                    Your shared trophy shelf is waiting!
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {sharedAchievements.map((ach) => (
                      <div
                        key={ach.id}
                        className="rounded-2xl bg-slate-50/70 dark:bg-slate-800/50 p-3.5 ring-1 ring-slate-200/70 dark:ring-slate-700/70"
                      >
                        <div className="flex items-start gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/60 text-lg">
                            {ach.icon}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-slate-900 dark:text-white">{ach.title}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{ach.description}</p>
                            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              {ach.size} · {new Date(ach.unlockedAt).toLocaleDateString()}
                            </p>
                          </div>
                          {!ach.isAutoBadge && (
                            <button
                              type="button"
                              onClick={() => props.onDeleteSharedAchievement(ach.id)}
                              aria-label="Delete shared win"
                              className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                        <div className="pl-12">
                          <CheerBar
                            targetType="achievement"
                            targetId={ach.id}
                            cheers={cheers}
                            currentUserId={currentUserId}
                            partnerName={partner.displayName}
                            onSendCheer={props.onSendCheer}
                            onDeleteCheer={props.onDeleteCheer}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {subTab === 'partner' && (
            <PartnerSpaceView
              partner={partner}
              partnerGrants={partnerGrants}
              partnerSpace={partnerSpace}
              loading={partnerLoading}
              cheers={cheers}
              currentUserId={currentUserId}
              onSendCheer={props.onSendCheer}
              onDeleteCheer={props.onDeleteCheer}
            />
          )}

          {subTab === 'privacy' && (
            <PrivacyControlsCard
              partner={partner}
              myGrants={myGrants}
              partnerGrants={partnerGrants}
              onToggleGrant={props.onToggleMyGrant}
              showUnlink
              onUnlink={props.onUnlink}
            />
          )}
        </>
      )}
    </div>
  );
}
