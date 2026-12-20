import {
  ArrowRight,
  CalendarHeart,
  HandHeart,
  HelpCircle,
  MailOpen,
  MessageCircleHeart,
  MessageSquareHeart,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  LOVE_NOTE_PRESETS,
  WEEKDAY_NAMES,
  buildDefaultPlannerDays,
  formatRecapSummary,
  getDailyQuizQuestions,
  getDailyTopic,
  getPresetForTheme,
} from '../../content/coupleContent';
import { buildTasteRecommendations } from '../../content/tasteQuestions';
import type { TastePreferences } from '../../content/tasteQuestions';
import type {
  CouplePlannerDay,
  CoupleWeeklyRecap,
  DailyQuizSubmission,
  LoveNote,
  PartnerProfile,
  TopicLog,
  UsSubTab,
} from '../../types';
import { getTodayStr } from '../../utils/notifications';

interface CoupleOverviewProps {
  coupleId: string;
  currentUserId: string | null;
  myTastes?: TastePreferences;
  partner: PartnerProfile;
  showFaithFeatures: boolean;
  quizSubmissions: DailyQuizSubmission[];
  partnerSubmittedToday: boolean;
  pendingAskCount: number;
  topicLogs: TopicLog[];
  plannerDays: CouplePlannerDay[];
  loveNotes: LoveNote[];
  unreadLoveNotesCount: number;
  weeklyRecap: CoupleWeeklyRecap;
  onNavigateSub: (sub: UsSubTab) => void;
  onSendLoveNote: (emoji: string, message: string) => Promise<void>;
  onMarkNotesRead: () => Promise<void>;
  onDeleteLoveNote: (id: string) => Promise<void>;
}

export function CoupleOverview(props: CoupleOverviewProps) {
  const {
    coupleId,
    currentUserId,
    myTastes,
    partner,
    showFaithFeatures,
    quizSubmissions,
    partnerSubmittedToday,
    pendingAskCount,
    topicLogs,
    plannerDays,
    loveNotes,
    unreadLoveNotesCount,
    weeklyRecap,
    onNavigateSub,
  } = props;

  const today = getTodayStr();
  const [todayDow] = useState(() => new Date().getDay());
  const defaults = useMemo(() => buildDefaultPlannerDays(coupleId), [coupleId]);
  const todayPlan =
    plannerDays.find((d) => d.dayOfWeek === todayDow) ??
    defaults.find((d) => d.dayOfWeek === todayDow)!;
  const preset = getPresetForTheme(todayPlan.themeKey);

  const todayQuizQs = useMemo(() => getDailyQuizQuestions(coupleId, today), [coupleId, today]);
  const myQuiz = quizSubmissions.find((q) => q.quizDate === today && q.userId === currentUserId);
  const partnerQuiz = quizSubmissions.find((q) => q.quizDate === today && q.userId !== currentUserId);
  const matchScore =
    myQuiz && partnerQuiz
      ? todayQuizQs.filter((q) => myQuiz.answers[q.id] === partnerQuiz.answers[q.id]).length
      : null;

  const todayTopic = useMemo(() => getDailyTopic(coupleId, today), [coupleId, today]);
  const todayTopicLog = topicLogs.find((t) => t.topicDate === today);
  const tasteRecs = useMemo(
    () => buildTasteRecommendations(myTastes, partner.tastePreferences),
    [myTastes, partner.tastePreferences]
  );

  const [noteEmoji, setNoteEmoji] = useState('💛');
  const [noteMsg, setNoteMsg] = useState('');

  const handleSendNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteMsg.trim()) return;
    await props.onSendLoveNote(noteEmoji, noteMsg.trim());
    setNoteMsg('');
  };

  return (
    <div className="space-y-5">
      {/* Today's Theme Spotlight */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl ${preset.accentBg}`}>
            {todayPlan.emoji}
          </span>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-pink-600 dark:text-pink-400">
              Today · {WEEKDAY_NAMES[todayDow]}
            </p>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {todayPlan.label}
              {todayPlan.plannedTime ? ` · ${todayPlan.plannedTime}` : ''}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {todayPlan.notes || preset.ideas[0]}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigateSub(todayPlan.themeKey === 'prayer' && showFaithFeatures ? 'prayer' : 'planner')}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
        >
          {todayPlan.themeKey === 'prayer' && showFaithFeatures ? 'Open Prayer' : 'Weekly Planner'}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Quick Action Grid */}
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onNavigateSub('quiz')}
          className="group rounded-3xl bg-white dark:bg-slate-900 p-4 text-left shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 hover:ring-violet-400 transition cursor-pointer space-y-1.5"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-300">
              <HelpCircle className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-violet-50 dark:bg-violet-950/50 px-2.5 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-300">
              {matchScore !== null
                ? `${matchScore}/5 Matched! ✨`
                : myQuiz
                  ? 'Waiting…'
                  : partnerSubmittedToday
                    ? 'Your turn!'
                    : 'Ready'}
            </span>
          </div>
          <p className="font-display text-base font-bold text-slate-900 dark:text-white">Daily Couple Quiz</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {matchScore !== null
              ? 'Tap to compare today’s answers.'
              : myQuiz
                ? `Waiting for ${partner.displayName.split(' ')[0]} to answer.`
                : '5 fresh questions randomized for today.'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSub('ask')}
          className="group rounded-3xl bg-white dark:bg-slate-900 p-4 text-left shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 hover:ring-pink-400 transition cursor-pointer space-y-1.5"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink-100 dark:bg-pink-950/60 text-pink-600 dark:text-pink-300">
              <MessageSquareHeart className="h-5 w-5" />
            </span>
            {pendingAskCount > 0 ? (
              <span className="rounded-full bg-rose-500 px-2.5 py-0.5 text-[10px] font-bold text-white">
                {pendingAskCount} waiting!
              </span>
            ) : (
              <span className="rounded-full bg-pink-50 dark:bg-pink-950/50 px-2.5 py-0.5 text-[10px] font-bold text-pink-700 dark:text-pink-300">
                Ask &amp; Reveal
              </span>
            )}
          </div>
          <p className="font-display text-base font-bold text-slate-900 dark:text-white">Ask Each Other</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {pendingAskCount > 0
              ? `${partner.displayName.split(' ')[0]} sent you questions — answer for instant reveal!`
              : 'Pick questions & see their real answer right after answering.'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSub('topics')}
          className="group rounded-3xl bg-white dark:bg-slate-900 p-4 text-left shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 hover:ring-sky-400 transition cursor-pointer space-y-1.5"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300">
              <MessageCircleHeart className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-sky-50 dark:bg-sky-950/50 px-2.5 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
              {todayTopicLog?.discussed ? 'Talked ✓' : todayTopic.category}
            </span>
          </div>
          <p className="font-display text-base font-bold text-slate-900 dark:text-white">Today’s Topic</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{todayTopic.prompt}</p>
        </button>

        {showFaithFeatures ? (
          <button
            type="button"
            onClick={() => onNavigateSub('prayer')}
            className="group rounded-3xl bg-white dark:bg-slate-900 p-4 text-left shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 hover:ring-amber-400 transition cursor-pointer space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300">
                <HandHeart className="h-5 w-5" />
              </span>
              <span className="rounded-full bg-amber-50 dark:bg-amber-950/50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                Daily Prompt
              </span>
            </div>
            <p className="font-display text-base font-bold text-slate-900 dark:text-white">Prayer &amp; Reflection</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fun couple prayer prompts, gratitude &amp; shared prayer points.
            </p>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigateSub('planner')}
            className="group rounded-3xl bg-white dark:bg-slate-900 p-4 text-left shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 hover:ring-amber-400 transition cursor-pointer space-y-1.5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300">
              <CalendarHeart className="h-5 w-5" />
            </span>
            <p className="font-display text-base font-bold text-slate-900 dark:text-white">Weekly Planner</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Customize daily themes for your week together.
            </p>
          </button>
        )}
      </div>

      {/* Personalized Taste Recommendations */}
      {tasteRecs.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {tasteRecs.map((rec) => (
            <div
              key={rec.title}
              className="rounded-3xl bg-gradient-to-br from-rose-50 to-amber-50 dark:from-rose-950/30 dark:to-amber-950/20 p-4 ring-1 ring-rose-200/70 dark:ring-rose-900/50 flex items-start gap-3"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white dark:bg-slate-900 text-xl shadow-sm">
                {rec.emoji}
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  Tailored for you two ✨
                </p>
                <p className="font-display text-sm font-bold text-slate-900 dark:text-white">{rec.title}</p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{rec.body}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Love Notes */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            💌 Love Notes &amp; Quick Encouragement
          </h3>
          {unreadLoveNotesCount > 0 && (
            <button
              type="button"
              onClick={() => void props.onMarkNotesRead()}
              className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1 text-[10px] font-bold text-rose-700 dark:text-rose-300 cursor-pointer"
            >
              <MailOpen className="h-3 w-3" />
              Mark {unreadLoveNotesCount} read
            </button>
          )}
        </div>

        {/* 1-tap presets */}
        <div className="flex flex-wrap gap-1.5">
          {LOVE_NOTE_PRESETS.map((p) => (
            <button
              key={p.message}
              type="button"
              onClick={() => void props.onSendLoveNote(p.emoji, p.message)}
              className="rounded-full bg-pink-50 dark:bg-pink-950/40 px-3 py-1 text-[11px] font-bold text-pink-700 dark:text-pink-200 ring-1 ring-pink-200/70 dark:ring-pink-900/60 hover:bg-pink-100 dark:hover:bg-pink-900/60 transition cursor-pointer"
            >
              {p.emoji} {p.message}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => void handleSendNote(e)} className="flex gap-2">
          <select
            value={noteEmoji}
            onChange={(e) => setNoteEmoji(e.target.value)}
            aria-label="Note emoji"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-2 text-base"
          >
            {['💛', '❤️', '🙏', '🤗', '✨', '🔥', '😂', '🌹'].map((em) => (
              <option key={em} value={em}>
                {em}
              </option>
            ))}
          </select>
          <input
            type="text"
            maxLength={280}
            value={noteMsg}
            onChange={(e) => setNoteMsg(e.target.value)}
            placeholder={`Write a sweet note to ${partner.displayName.split(' ')[0]}…`}
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-pink-400"
          />
          <button
            type="submit"
            disabled={!noteMsg.trim()}
            className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            Send
          </button>
        </form>

        {loveNotes.length > 0 && (
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {loveNotes.slice(0, 6).map((n) => {
              const isMine = n.senderId === currentUserId;
              const unread = !isMine && !n.readAt;
              return (
                <div
                  key={n.id}
                  className={`flex items-start justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs ring-1 ${
                    unread
                      ? 'bg-rose-50 dark:bg-rose-950/40 ring-rose-300 dark:ring-rose-800'
                      : isMine
                        ? 'bg-indigo-50/70 dark:bg-indigo-950/30 ring-indigo-200/70 dark:ring-indigo-900/50'
                        : 'bg-slate-50 dark:bg-slate-800/60 ring-slate-200/70 dark:ring-slate-700/60'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {n.emoji} {n.message}
                    </p>
                    <p className="mt-0.5 text-[10px] font-semibold text-slate-400">
                      {isMine ? 'You' : `${partner.avatarEmoji} ${partner.displayName.split(' ')[0]}`} ·{' '}
                      {new Date(n.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      {unread ? ' · New!' : ''}
                    </p>
                  </div>
                  {isMine && (
                    <button
                      type="button"
                      onClick={() => void props.onDeleteLoveNote(n.id)}
                      aria-label="Delete love note"
                      className="text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Our Week Together recap */}
      <section className="rounded-3xl bg-gradient-to-br from-indigo-50 via-violet-50 to-pink-50 dark:from-indigo-950/40 dark:via-violet-950/30 dark:to-pink-950/30 p-5 ring-1 ring-violet-200/70 dark:ring-violet-900/60 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-300" />
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Our Week Together
          </h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {[
            { label: 'Quizzes', val: weeklyRecap.quizzesCompleted },
            { label: 'Q&As', val: weeklyRecap.questionsAnswered },
            { label: 'Topics', val: weeklyRecap.topicsDiscussed },
            ...(showFaithFeatures ? [{ label: 'Answered Prayers', val: weeklyRecap.prayersAnswered }] : []),
            { label: 'Love Notes', val: weeklyRecap.loveNotesSent },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl bg-white/80 dark:bg-slate-900/70 p-3 text-center ring-1 ring-slate-200/60 dark:ring-slate-800"
            >
              <p className="font-display text-xl font-bold text-indigo-700 dark:text-indigo-300">{stat.val}</p>
              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{stat.label}</p>
            </div>
          ))}
        </div>
        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          {formatRecapSummary(weeklyRecap)}
        </p>
      </section>
    </div>
  );
}
