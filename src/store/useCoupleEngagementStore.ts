import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { COUPLE_BADGE_DEFINITIONS } from '../content/coupleContent';
import type { CoupleBadgeCheckInput } from '../content/coupleContent';
import {
  answerQuestionItemRpc,
  awardCoupleBadge,
  createQuestionSet,
  fetchEngagementBundle,
  insertLoveNote,
  insertPrayerPoint,
  markPartnerLoveNotesRead,
  markQuestionMatchRpc,
  removeLoveNote,
  removePrayerPoint,
  removeQuestionSet,
  submitDailyQuiz,
  updatePrayerAnswered,
  upsertPlannerDay,
  upsertTopicLog,
} from '../data/engagementApi';
import { supabase } from '../lib/supabase';
import type {
  CelebrationEvent,
  CouplePlannerDay,
  CoupleWeeklyRecap,
  DailyQuizSubmission,
  LoveNote,
  PrayerPoint,
  QuestionSet,
  TopicLog,
} from '../types';
import { playGoalCompleteSound, playTaskCompleteSound } from '../utils/audio';
import { triggerBigConfetti, triggerTaskConfetti } from '../utils/celebrations';
import { getTodayStr } from '../utils/notifications';

interface EngagementState {
  quizSubmissions: DailyQuizSubmission[];
  partnerSubmittedToday: boolean;
  questionSets: QuestionSet[];
  topicLogs: TopicLog[];
  plannerDays: CouplePlannerDay[];
  prayerPoints: PrayerPoint[];
  loveNotes: LoveNote[];
}

const EMPTY_STATE: EngagementState = {
  quizSubmissions: [],
  partnerSubmittedToday: false,
  questionSets: [],
  topicLogs: [],
  plannerDays: [],
  prayerPoints: [],
  loveNotes: [],
};

function sevenDaysAgoIso(): string {
  return new Date(Date.now() - 7 * 86_400_000).toISOString();
}

export function useCoupleEngagementStore(options: {
  coupleId: string | null;
  partnerId: string | null;
  coupleStreak: number;
  existingBadgeKeys: Set<string>;
  soundEnabled: boolean;
  onCelebrate?: (event: CelebrationEvent) => void;
  onCoupleActivity?: () => void;
  onBadgeAwarded?: () => void;
}) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const {
    coupleId,
    partnerId,
    coupleStreak,
    existingBadgeKeys,
    soundEnabled,
    onCelebrate,
    onCoupleActivity,
    onBadgeAwarded,
  } = options;

  const [state, setState] = useState<EngagementState>(EMPTY_STATE);
  const [loading, setLoading] = useState(Boolean(coupleId));
  const [error, setError] = useState<string | null>(null);

  const stateRef = useRef<EngagementState>(state);
  const seqRef = useRef(0);
  const reloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const awardedKeysRef = useRef<Set<string>>(new Set());

  const commit = useCallback((next: EngagementState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const loadAll = useCallback(
    async (cid: string, opts?: { silent?: boolean }) => {
      const seq = ++seqRef.current;
      if (!opts?.silent) setLoading(true);
      try {
        const bundle = await fetchEngagementBundle(cid, getTodayStr());
        if (seq !== seqRef.current) return;
        commit(bundle);
      } catch (err) {
        if (seq !== seqRef.current) return;
        setError(err instanceof Error ? err.message : 'Could not load couple activities.');
      } finally {
        if (seq === seqRef.current && !opts?.silent) setLoading(false);
      }
    },
    [commit]
  );

  const scheduleReload = useCallback(() => {
    if (!coupleId) return;
    if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    reloadTimerRef.current = setTimeout(() => {
      void loadAll(coupleId, { silent: true });
    }, 240);
  }, [coupleId, loadAll]);

  useEffect(() => {
    if (!coupleId) {
      seqRef.current++;
      stateRef.current = EMPTY_STATE;
      return;
    }
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadAll(coupleId);
    });
    return () => {
      cancelled = true;
      if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    };
  }, [coupleId, loadAll]);

  // Realtime subscription on all 7 engagement tables
  useEffect(() => {
    if (!coupleId) return;
    const channel = supabase
      .channel(`couple-eng-${coupleId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_quiz_answers', filter: `couple_id=eq.${coupleId}` }, () => scheduleReload())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'question_sets', filter: `couple_id=eq.${coupleId}` }, () => scheduleReload())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'question_items' }, () => scheduleReload())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'topic_logs', filter: `couple_id=eq.${coupleId}` }, () => scheduleReload())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'couple_planner_days', filter: `couple_id=eq.${coupleId}` }, () => scheduleReload())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'prayer_points', filter: `couple_id=eq.${coupleId}` }, () => scheduleReload())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'love_notes', filter: `couple_id=eq.${coupleId}` }, () => scheduleReload())
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [coupleId, scheduleReload]);

  const celebrate = useCallback(
    (big: boolean, title: string, subtitle: string, xp: number) => {
      if (big) {
        triggerBigConfetti();
        playGoalCompleteSound(soundEnabled);
      } else {
        triggerTaskConfetti();
        playTaskCompleteSound(soundEnabled);
      }
      onCelebrate?.({ id: crypto.randomUUID(), title, subtitle, xp, kind: big ? 'achievement' : 'task' });
    },
    [soundEnabled, onCelebrate]
  );

  const checkAndAwardBadges = useCallback(
    (next: EngagementState) => {
      if (!coupleId || !userId) return;
      const quizDates = new Map<string, Set<string>>();
      for (const q of next.quizSubmissions) {
        const set = quizDates.get(q.quizDate) ?? new Set<string>();
        set.add(q.userId);
        quizDates.set(q.quizDate, set);
      }
      const quizzesCompleted = Array.from(quizDates.values()).filter((s) => s.size >= 2).length;
      const questionsAnswered = next.questionSets.reduce(
        (acc, s) => acc + s.items.filter((i) => i.answeredAt !== null).length,
        0
      );
      const input: CoupleBadgeCheckInput = {
        coupleStreak,
        quizzesCompleted,
        questionsAnswered,
        topicsDiscussed: next.topicLogs.filter((t) => t.discussed).length,
        prayersAnswered: next.prayerPoints.filter((p) => p.answered).length,
        loveNotesTotal: next.loveNotes.length,
      };
      for (const def of COUPLE_BADGE_DEFINITIONS) {
        if (!existingBadgeKeys.has(def.key) && !awardedKeysRef.current.has(def.key) && def.check(input)) {
          awardedKeysRef.current.add(def.key);
          void awardCoupleBadge(coupleId, userId, def).then(({ error: err }) => {
            if (!err) onBadgeAwarded?.();
          });
        }
      }
    },
    [coupleId, userId, coupleStreak, existingBadgeKeys, onBadgeAwarded]
  );

  // Actions
  const submitQuiz = useCallback(
    async (quizDate: string, answers: Record<string, number>) => {
      if (!coupleId || !userId) return { error: 'Not connected yet.' };
      setError(null);
      const { error: err } = await submitDailyQuiz(coupleId, userId, quizDate, answers);
      if (err) {
        setError(err);
        return { error: err };
      }
      await loadAll(coupleId, { silent: true });
      onCoupleActivity?.();
      const next = stateRef.current;
      const todayRows = next.quizSubmissions.filter((q) => q.quizDate === quizDate);
      if (todayRows.length >= 2) {
        celebrate(true, 'Daily Quiz Revealed! 🎉', 'See how well you matched today!', 40);
      } else {
        celebrate(false, 'Quiz Submitted! ✨', 'Results unlock the moment your spouse answers!', 20);
      }
      checkAndAwardBadges(next);
      return { error: null };
    },
    [coupleId, userId, loadAll, onCoupleActivity, celebrate, checkAndAwardBadges]
  );

  const sendQuestionSet = useCallback(
    async (title: string, items: { prompt: string; authorAnswer: string }[]) => {
      if (!coupleId || !userId || !partnerId) return { error: 'Not connected yet.' };
      setError(null);
      const { error: err } = await createQuestionSet(coupleId, userId, partnerId, title, items);
      if (err) {
        setError(err);
        return { error: err };
      }
      await loadAll(coupleId, { silent: true });
      onCoupleActivity?.();
      celebrate(false, 'Questions Sent! 💌', 'Your spouse gets instant reveals after each answer!', 20);
      return { error: null };
    },
    [coupleId, userId, partnerId, loadAll, onCoupleActivity, celebrate]
  );

  const deleteQuestionSet = useCallback(
    async (setId: string) => {
      if (!coupleId) return;
      commit({ ...stateRef.current, questionSets: stateRef.current.questionSets.filter((s) => s.id !== setId) });
      const { error: err } = await removeQuestionSet(setId);
      if (err) {
        setError(err);
        void loadAll(coupleId, { silent: true });
      }
    },
    [coupleId, commit, loadAll]
  );

  const answerQuestion = useCallback(
    async (setId: string, itemId: string, answer: string) => {
      if (!coupleId) return { data: null, error: 'Not connected.' };
      const res = await answerQuestionItemRpc(itemId, answer);
      if (res.error || !res.data) {
        setError(res.error || 'Could not save answer.');
        return res;
      }
      const reveal = res.data;
      const nextSets = stateRef.current.questionSets.map((s) =>
        s.id === setId
          ? {
              ...s,
              completedAt: reveal.setCompleted ? reveal.answeredAt : s.completedAt,
              items: s.items.map((it) =>
                it.id === itemId
                  ? {
                      ...it,
                      authorAnswer: reveal.authorAnswer,
                      recipientAnswer: answer.trim(),
                      isMatch: reveal.isMatch,
                      answeredAt: reveal.answeredAt,
                    }
                  : it
              ),
            }
          : s
      );
      const next = { ...stateRef.current, questionSets: nextSets };
      commit(next);
      onCoupleActivity?.();
      if (reveal.setCompleted) {
        celebrate(true, 'Quiz Set Complete! 🏆', 'Look how well you know each other!', 45);
      } else if (reveal.isMatch) {
        celebrate(false, 'Exact Match! 🎉', 'You nailed your spouse’s answer!', 15);
      } else {
        playTaskCompleteSound(soundEnabled);
      }
      checkAndAwardBadges(next);
      return res;
    },
    [coupleId, commit, onCoupleActivity, celebrate, soundEnabled, checkAndAwardBadges]
  );

  const toggleQuestionMatch = useCallback(
    async (setId: string, itemId: string, isMatch: boolean) => {
      if (!coupleId) return;
      commit({
        ...stateRef.current,
        questionSets: stateRef.current.questionSets.map((s) =>
          s.id === setId
            ? { ...s, items: s.items.map((it) => (it.id === itemId ? { ...it, isMatch } : it)) }
            : s
        ),
      });
      const { error: err } = await markQuestionMatchRpc(itemId, isMatch);
      if (err) {
        setError(err);
        void loadAll(coupleId, { silent: true });
      }
    },
    [coupleId, commit, loadAll]
  );

  const saveTopicLog = useCallback(
    async (entry: { topicDate: string; topicId: string; topicPrompt: string; discussed: boolean; sharedNote?: string }) => {
      if (!coupleId || !userId) return;
      const prev = stateRef.current;
      const existing = prev.topicLogs.find((t) => t.topicDate === entry.topicDate);
      const wasDiscussed = Boolean(existing?.discussed);
      const updatedLog: TopicLog = {
        id: existing?.id ?? crypto.randomUUID(),
        coupleId,
        topicDate: entry.topicDate,
        topicId: entry.topicId,
        topicPrompt: entry.topicPrompt,
        discussed: entry.discussed,
        discussedAt: entry.discussed ? (existing?.discussedAt ?? new Date().toISOString()) : undefined,
        sharedNote: entry.sharedNote,
        updatedBy: userId,
        updatedAt: new Date().toISOString(),
      };
      const nextLogs = existing
        ? prev.topicLogs.map((t) => (t.topicDate === entry.topicDate ? updatedLog : t))
        : [updatedLog, ...prev.topicLogs];
      const next = { ...prev, topicLogs: nextLogs };
      commit(next);
      if (entry.discussed && !wasDiscussed) {
        onCoupleActivity?.();
        celebrate(false, 'Great Conversation! 💬', 'Talking together keeps your bond bright.', 25);
      }
      const { error: err } = await upsertTopicLog(coupleId, userId, updatedLog);
      if (err) {
        setError(err);
        void loadAll(coupleId, { silent: true });
      } else {
        checkAndAwardBadges(next);
      }
    },
    [coupleId, userId, commit, onCoupleActivity, celebrate, loadAll, checkAndAwardBadges]
  );

  const savePlannerDay = useCallback(
    async (day: CouplePlannerDay) => {
      if (!coupleId) return;
      const prev = stateRef.current;
      const exists = prev.plannerDays.some((d) => d.dayOfWeek === day.dayOfWeek);
      const nextDays = exists
        ? prev.plannerDays.map((d) => (d.dayOfWeek === day.dayOfWeek ? day : d))
        : [...prev.plannerDays, day].sort((a, b) => a.dayOfWeek - b.dayOfWeek);
      commit({ ...prev, plannerDays: nextDays });
      const { error: err } = await upsertPlannerDay(coupleId, day);
      if (err) {
        setError(err);
        void loadAll(coupleId, { silent: true });
      }
    },
    [coupleId, commit, loadAll]
  );

  const addPrayerPoint = useCallback(
    async (title: string, notes?: string) => {
      if (!coupleId || !userId) return;
      const point: PrayerPoint = {
        id: crypto.randomUUID(),
        coupleId,
        createdBy: userId,
        title: title.trim(),
        notes: notes?.trim() || undefined,
        answered: false,
        createdAt: new Date().toISOString(),
      };
      commit({ ...stateRef.current, prayerPoints: [point, ...stateRef.current.prayerPoints] });
      onCoupleActivity?.();
      const { error: err } = await insertPrayerPoint(point);
      if (err) {
        setError(err);
        void loadAll(coupleId, { silent: true });
      }
    },
    [coupleId, userId, commit, onCoupleActivity, loadAll]
  );

  const togglePrayerAnswered = useCallback(
    async (id: string, answered: boolean, answeredNote?: string) => {
      if (!coupleId) return;
      const nextPoints = stateRef.current.prayerPoints.map((p) =>
        p.id === id
          ? {
              ...p,
              answered,
              answeredAt: answered ? new Date().toISOString() : undefined,
              answeredNote: answered ? (answeredNote?.trim() || undefined) : undefined,
            }
          : p
      );
      const next = { ...stateRef.current, prayerPoints: nextPoints };
      commit(next);
      if (answered) {
        onCoupleActivity?.();
        celebrate(true, 'Answered Prayer! 🙏✨', 'What a joyful testimony to remember together!', 50);
      }
      const { error: err } = await updatePrayerAnswered(id, answered, answeredNote);
      if (err) {
        setError(err);
        void loadAll(coupleId, { silent: true });
      } else {
        checkAndAwardBadges(next);
      }
    },
    [coupleId, commit, onCoupleActivity, celebrate, loadAll, checkAndAwardBadges]
  );

  const deletePrayerPoint = useCallback(
    async (id: string) => {
      if (!coupleId) return;
      commit({ ...stateRef.current, prayerPoints: stateRef.current.prayerPoints.filter((p) => p.id !== id) });
      const { error: err } = await removePrayerPoint(id);
      if (err) {
        setError(err);
        void loadAll(coupleId, { silent: true });
      }
    },
    [coupleId, commit, loadAll]
  );

  const sendLoveNote = useCallback(
    async (emoji: string, message: string) => {
      if (!coupleId || !userId || !message.trim()) return;
      const note: LoveNote = {
        id: crypto.randomUUID(),
        coupleId,
        senderId: userId,
        emoji,
        message: message.trim(),
        createdAt: new Date().toISOString(),
      };
      const next = { ...stateRef.current, loveNotes: [note, ...stateRef.current.loveNotes] };
      commit(next);
      onCoupleActivity?.();
      celebrate(false, 'Love Note Sent! 💌', 'A little encouragement goes a long way!', 10);
      const { error: err } = await insertLoveNote(note);
      if (err) {
        setError(err);
        void loadAll(coupleId, { silent: true });
      } else {
        checkAndAwardBadges(next);
      }
    },
    [coupleId, userId, commit, onCoupleActivity, celebrate, loadAll, checkAndAwardBadges]
  );

  const markLoveNotesRead = useCallback(async () => {
    if (!coupleId || !userId) return;
    const now = new Date().toISOString();
    commit({
      ...stateRef.current,
      loveNotes: stateRef.current.loveNotes.map((n) =>
        n.senderId !== userId && !n.readAt ? { ...n, readAt: now } : n
      ),
    });
    await markPartnerLoveNotesRead(coupleId, userId);
  }, [coupleId, userId, commit]);

  const deleteLoveNote = useCallback(
    async (id: string) => {
      if (!coupleId) return;
      commit({ ...stateRef.current, loveNotes: stateRef.current.loveNotes.filter((n) => n.id !== id) });
      const { error: err } = await removeLoveNote(id);
      if (err) {
        setError(err);
        void loadAll(coupleId, { silent: true });
      }
    },
    [coupleId, commit, loadAll]
  );

  const active = coupleId ? state : EMPTY_STATE;

  // Derived counters for sidebar badges & weekly recap
  const pendingAskCount = useMemo(
    () =>
      active.questionSets
        .filter((s) => s.recipientId === userId)
        .reduce((sum, s) => sum + s.items.filter((i) => !i.answeredAt).length, 0),
    [active.questionSets, userId]
  );

  const unreadLoveNotesCount = useMemo(
    () => active.loveNotes.filter((n) => n.senderId !== userId && !n.readAt).length,
    [active.loveNotes, userId]
  );

  const weeklyRecap = useMemo<CoupleWeeklyRecap>(() => {
    const cutoff = sevenDaysAgoIso();
    const quizDates = new Map<string, Set<string>>();
    for (const q of active.quizSubmissions) {
      if (q.submittedAt >= cutoff) {
        const s = quizDates.get(q.quizDate) ?? new Set<string>();
        s.add(q.userId);
        quizDates.set(q.quizDate, s);
      }
    }
    return {
      quizzesCompleted: Array.from(quizDates.values()).filter((s) => s.size >= 2).length,
      questionsAnswered: active.questionSets.reduce(
        (sum, s) => sum + s.items.filter((i) => i.answeredAt && i.answeredAt >= cutoff).length,
        0
      ),
      topicsDiscussed: active.topicLogs.filter((t) => t.discussed && (t.discussedAt || t.updatedAt) >= cutoff).length,
      prayersAnswered: active.prayerPoints.filter((p) => p.answered && p.answeredAt && p.answeredAt >= cutoff).length,
      loveNotesSent: active.loveNotes.filter((n) => n.createdAt >= cutoff).length,
    };
  }, [active]);

  return {
    ...active,
    loading: coupleId ? loading : false,
    error: coupleId ? error : null,
    clearError: () => setError(null),
    pendingAskCount,
    unreadLoveNotesCount,
    weeklyRecap,
    submitQuiz,
    sendQuestionSet,
    deleteQuestionSet,
    answerQuestion,
    toggleQuestionMatch,
    saveTopicLog,
    savePlannerDay,
    addPrayerPoint,
    togglePrayerAnswered,
    deletePrayerPoint,
    sendLoveNote,
    markLoveNotesRead,
    deleteLoveNote,
  };
}
