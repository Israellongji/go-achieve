import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import {
  EMPTY_GRANTS,
  acceptCoupleInvite,
  cancelCoupleInvite,
  createCoupleInvite,
  fetchCoupleContext,
  fetchPartnerSpace,
  insertSharedAchievement,
  insertSharedGoalWithMilestones,
  insertSharedTask,
  removeCheer,
  setAccessGrant,
  unlinkCouple,
  updateCoupleDetails,
  upsertCheer,
} from '../data/coupleApi';
import {
  removeAchievement,
  removeGoal,
  removeTask,
  updateGoalCompleted,
  updateMilestoneCompleted,
  updateTaskCompleted,
} from '../data/plannerApi';
import { supabase } from '../lib/supabase';
import type {
  AccessGrantMap,
  AchievementEntry,
  AchievementSize,
  Category,
  CelebrationEvent,
  CheerItem,
  CheerTargetType,
  CoupleInfo,
  CoupleInvite,
  GoalItem,
  PartnerProfile,
  PartnerSpaceData,
  ShareSection,
  TaskItem,
} from '../types';
import { playGoalCompleteSound, playTaskCompleteSound } from '../utils/audio';
import { triggerBigConfetti, triggerTaskConfetti } from '../utils/celebrations';
import { getTodayStr } from '../utils/notifications';

const EMPTY_PARTNER_SPACE: PartnerSpaceData = {
  activities: [],
  tasks: [],
  goals: [],
  achievements: [],
};

interface CoupleState {
  couple: CoupleInfo | null;
  partner: PartnerProfile | null;
  pendingInvite: CoupleInvite | null;
  myGrants: AccessGrantMap;
  partnerGrants: AccessGrantMap;
  sharedTasks: TaskItem[];
  sharedGoals: GoalItem[];
  sharedAchievements: AchievementEntry[];
  cheers: CheerItem[];
  partnerSpace: PartnerSpaceData;
}

const EMPTY_COUPLE_STATE: CoupleState = {
  couple: null,
  partner: null,
  pendingInvite: null,
  myGrants: { ...EMPTY_GRANTS },
  partnerGrants: { ...EMPTY_GRANTS },
  sharedTasks: [],
  sharedGoals: [],
  sharedAchievements: [],
  cheers: [],
  partnerSpace: EMPTY_PARTNER_SPACE,
};

function addDaysStr(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function hasAnyGrant(grants: AccessGrantMap): boolean {
  return grants.activities || grants.tasks || grants.goals || grants.achievements;
}

export function useCoupleStore(options: {
  soundEnabled: boolean;
  onCelebrate?: (event: CelebrationEvent) => void;
}) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { soundEnabled, onCelebrate } = options;

  const [state, setState] = useState<CoupleState>(EMPTY_COUPLE_STATE);
  const [loading, setLoading] = useState(Boolean(userId));
  const [partnerLoading, setPartnerLoading] = useState(false);
  const [coupleError, setCoupleError] = useState<string | null>(null);

  const stateRef = useRef<CoupleState>(state);
  const loadSeqRef = useRef(0);
  const reloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const commit = useCallback((next: CoupleState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const loadAll = useCallback(
    async (uid: string, opts?: { silent?: boolean }) => {
      const seq = ++loadSeqRef.current;
      if (!opts?.silent) setLoading(true);
      try {
        const ctx = await fetchCoupleContext(uid);
        if (seq !== loadSeqRef.current) return;

        let partnerSpace = EMPTY_PARTNER_SPACE;
        if (ctx.partner && hasAnyGrant(ctx.partnerGrants)) {
          setPartnerLoading(true);
          try {
            partnerSpace = await fetchPartnerSpace(ctx.partner.id, ctx.partnerGrants);
          } finally {
            if (seq === loadSeqRef.current) setPartnerLoading(false);
          }
        }
        if (seq !== loadSeqRef.current) return;

        commit({
          couple: ctx.couple,
          partner: ctx.partner,
          pendingInvite: ctx.pendingInvite,
          myGrants: ctx.myGrants,
          partnerGrants: ctx.partnerGrants,
          sharedTasks: ctx.sharedTasks,
          sharedGoals: ctx.sharedGoals,
          sharedAchievements: ctx.sharedAchievements,
          cheers: ctx.cheers,
          partnerSpace,
        });
      } catch (err) {
        if (seq !== loadSeqRef.current) return;
        setCoupleError(err instanceof Error ? err.message : 'Could not load couple space.');
      } finally {
        if (seq === loadSeqRef.current && !opts?.silent) setLoading(false);
      }
    },
    [commit]
  );

  const scheduleSilentReload = useCallback(() => {
    if (!userId) return;
    if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    reloadTimerRef.current = setTimeout(() => {
      void loadAll(userId, { silent: true });
    }, 220);
  }, [userId, loadAll]);

  // Initial load on user change
  useEffect(() => {
    if (!userId) {
      loadSeqRef.current++;
      stateRef.current = EMPTY_COUPLE_STATE;
      return;
    }
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadAll(userId);
    });
    return () => {
      cancelled = true;
      if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    };
  }, [userId, loadAll]);

  // Realtime subscription
  const coupleId = state.couple?.id ?? null;
  useEffect(() => {
    if (!userId) return;

    const channel = supabase.channel(`couple-sync-${userId}`);

    if (!coupleId) {
      // Waiting for spouse to accept our invite
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'couple_members', filter: `user_id=eq.${userId}` },
        () => scheduleSilentReload()
      );
    } else {
      channel
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'couples', filter: `id=eq.${coupleId}` },
          () => scheduleSilentReload()
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'couple_members', filter: `couple_id=eq.${coupleId}` },
          () => scheduleSilentReload()
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'access_grants', filter: `couple_id=eq.${coupleId}` },
          () => scheduleSilentReload()
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'tasks', filter: `couple_id=eq.${coupleId}` },
          () => scheduleSilentReload()
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'goals', filter: `couple_id=eq.${coupleId}` },
          () => scheduleSilentReload()
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'goal_milestones' },
          () => scheduleSilentReload()
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'achievements', filter: `couple_id=eq.${coupleId}` },
          () => scheduleSilentReload()
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'cheers', filter: `couple_id=eq.${coupleId}` },
          () => scheduleSilentReload()
        );
    }

    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, coupleId, scheduleSilentReload]);

  const bumpCoupleStreak = useCallback(() => {
    const couple = stateRef.current.couple;
    if (!couple) return;
    const today = getTodayStr();
    if (couple.lastActiveDate === today) return;
    const yesterday = addDaysStr(today, -1);
    const nextStreak = couple.lastActiveDate === yesterday ? couple.streak + 1 : 1;
    commit({
      ...stateRef.current,
      couple: { ...couple, streak: nextStreak, lastActiveDate: today },
    });
    void updateCoupleDetails(couple.id, { streak: nextStreak, lastActiveDate: today });
  }, [commit]);

  const celebrateShared = useCallback(
    (kind: CelebrationEvent['kind'], title: string, subtitle: string, xp: number) => {
      if (kind === 'goal' || kind === 'achievement') {
        triggerBigConfetti();
        playGoalCompleteSound(soundEnabled);
      } else {
        triggerTaskConfetti();
        playTaskCompleteSound(soundEnabled);
      }
      onCelebrate?.({ id: crypto.randomUUID(), title, subtitle, xp, kind });
    },
    [soundEnabled, onCelebrate]
  );

  // Pairing actions
  const generateInvite = useCallback(async () => {
    setCoupleError(null);
    const { invite, error } = await createCoupleInvite();
    if (error || !invite) {
      setCoupleError(error || 'Could not generate invite code.');
      return { error: error || 'Could not generate invite code.' };
    }
    commit({ ...stateRef.current, pendingInvite: invite });
    return { error: null };
  }, [commit]);

  const cancelInvite = useCallback(async () => {
    if (!userId) return;
    setCoupleError(null);
    commit({ ...stateRef.current, pendingInvite: null });
    const { error } = await cancelCoupleInvite(userId);
    if (error) {
      setCoupleError(error);
      void loadAll(userId, { silent: true });
    }
  }, [userId, commit, loadAll]);

  const acceptInviteCode = useCallback(
    async (code: string) => {
      if (!userId) return { error: 'Please sign in first.' };
      setCoupleError(null);
      const { coupleId: newCoupleId, error } = await acceptCoupleInvite(code);
      if (error || !newCoupleId) {
        return { error: error || 'Could not connect with that code.' };
      }
      await loadAll(userId);
      celebrateShared(
        'achievement',
        'Connected Together! 💞',
        'Your shared couple space is ready. Grow and celebrate side by side!',
        50
      );
      return { error: null };
    },
    [userId, loadAll, celebrateShared]
  );

  const unlink = useCallback(async () => {
    if (!userId) return { error: 'Not signed in.' };
    setCoupleError(null);
    const { error } = await unlinkCouple();
    if (error) {
      setCoupleError(error);
      return { error };
    }
    commit(EMPTY_COUPLE_STATE);
    return { error: null };
  }, [userId, commit]);

  // Couple info
  const updateCoupleInfo = useCallback(
    async (patch: { name?: string | null; anniversaryDate?: string | null }) => {
      const couple = stateRef.current.couple;
      if (!couple) return;
      commit({
        ...stateRef.current,
        couple: {
          ...couple,
          name: patch.name !== undefined ? (patch.name ?? undefined) : couple.name,
          anniversaryDate:
            patch.anniversaryDate !== undefined ? (patch.anniversaryDate ?? undefined) : couple.anniversaryDate,
        },
      });
      const { error } = await updateCoupleDetails(couple.id, patch);
      if (error) {
        setCoupleError(error);
        if (userId) void loadAll(userId, { silent: true });
      }
    },
    [commit, userId, loadAll]
  );

  // Privacy grants
  const toggleMyGrant = useCallback(
    async (section: ShareSection) => {
      const { couple, partner, myGrants } = stateRef.current;
      if (!userId || !couple || !partner) return;
      const nextValue = !myGrants[section];
      commit({
        ...stateRef.current,
        myGrants: { ...myGrants, [section]: nextValue },
      });
      const { error } = await setAccessGrant(couple.id, userId, partner.id, section, nextValue);
      if (error) {
        setCoupleError(error);
        void loadAll(userId, { silent: true });
      }
    },
    [userId, commit, loadAll]
  );

  // Shared tasks
  const addSharedTask = useCallback(
    (input: Omit<TaskItem, 'id' | 'completed' | 'xpReward'>) => {
      const couple = stateRef.current.couple;
      if (!userId || !couple) return;
      const xpReward = input.priority === 'high' ? 35 : input.priority === 'medium' ? 25 : 15;
      const newTask: TaskItem = {
        ...input,
        id: crypto.randomUUID(),
        ownerId: userId,
        coupleId: couple.id,
        completed: false,
        xpReward,
      };
      commit({ ...stateRef.current, sharedTasks: [newTask, ...stateRef.current.sharedTasks] });
      void insertSharedTask(couple.id, userId, newTask).then(({ error }) => {
        if (error) {
          setCoupleError(error);
          void loadAll(userId, { silent: true });
        }
      });
    },
    [userId, commit, loadAll]
  );

  const toggleSharedTask = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      const target = prev.sharedTasks.find((t) => t.id === id);
      if (!target || !userId) return;
      const nowDone = !target.completed;
      const completedAt = nowDone ? new Date().toISOString() : undefined;
      commit({
        ...prev,
        sharedTasks: prev.sharedTasks.map((t) => (t.id === id ? { ...t, completed: nowDone, completedAt } : t)),
      });
      if (nowDone) {
        bumpCoupleStreak();
        celebrateShared('task', `Team Win: ${target.title}`, 'You two make an unstoppable team!', target.xpReward);
      }
      void updateTaskCompleted(id, nowDone, completedAt).then(({ error }) => {
        if (error) {
          setCoupleError(error);
          void loadAll(userId, { silent: true });
        }
      });
    },
    [userId, commit, bumpCoupleStreak, celebrateShared, loadAll]
  );

  const deleteSharedTask = useCallback(
    (id: string) => {
      if (!userId) return;
      commit({ ...stateRef.current, sharedTasks: stateRef.current.sharedTasks.filter((t) => t.id !== id) });
      void removeTask(id).then(({ error }) => {
        if (error) {
          setCoupleError(error);
          void loadAll(userId, { silent: true });
        }
      });
    },
    [userId, commit, loadAll]
  );

  // Shared goals
  const addSharedGoal = useCallback(
    (input: {
      title: string;
      description?: string;
      category: Category;
      timeframe: 'short-term' | 'long-term';
      targetDate: string;
      milestoneTitles: string[];
    }) => {
      const couple = stateRef.current.couple;
      if (!userId || !couple) return;
      const newGoal: GoalItem = {
        id: crypto.randomUUID(),
        ownerId: userId,
        coupleId: couple.id,
        title: input.title,
        description: input.description,
        category: input.category,
        timeframe: input.timeframe,
        targetDate: input.targetDate,
        milestones: input.milestoneTitles
          .map((t) => t.trim())
          .filter(Boolean)
          .map((title) => ({ id: crypto.randomUUID(), title, completed: false })),
        completed: false,
        xpReward: input.timeframe === 'long-term' ? 150 : 100,
      };
      commit({ ...stateRef.current, sharedGoals: [newGoal, ...stateRef.current.sharedGoals] });
      void insertSharedGoalWithMilestones(couple.id, userId, newGoal).then(({ error }) => {
        if (error) {
          setCoupleError(error);
          void loadAll(userId, { silent: true });
        }
      });
    },
    [userId, commit, loadAll]
  );

  const toggleSharedMilestone = useCallback(
    (goalId: string, milestoneId: string) => {
      const prev = stateRef.current;
      const goal = prev.sharedGoals.find((g) => g.id === goalId);
      const ms = goal?.milestones.find((m) => m.id === milestoneId);
      if (!goal || !ms || !userId) return;
      const nowDone = !ms.completed;
      commit({
        ...prev,
        sharedGoals: prev.sharedGoals.map((g) =>
          g.id === goalId
            ? { ...g, milestones: g.milestones.map((m) => (m.id === milestoneId ? { ...m, completed: nowDone } : m)) }
            : g
        ),
      });
      if (nowDone) {
        bumpCoupleStreak();
        celebrateShared('task', `Shared Milestone: ${ms.title}`, 'One step closer together!', 20);
      }
      void updateMilestoneCompleted(milestoneId, nowDone).then(({ error }) => {
        if (error) {
          setCoupleError(error);
          void loadAll(userId, { silent: true });
        }
      });
    },
    [userId, commit, bumpCoupleStreak, celebrateShared, loadAll]
  );

  const toggleSharedGoalComplete = useCallback(
    (goalId: string) => {
      const prev = stateRef.current;
      const target = prev.sharedGoals.find((g) => g.id === goalId);
      if (!target || !userId || !prev.couple) return;
      const nowDone = !target.completed;
      const completedAt = nowDone ? new Date().toISOString() : undefined;

      let nextAchievements = prev.sharedAchievements;
      let goalAch: AchievementEntry | null = null;
      if (nowDone) {
        goalAch = {
          id: crypto.randomUUID(),
          ownerId: userId,
          coupleId: prev.couple.id,
          title: `Achieved Together: ${target.title}`,
          description: target.description || 'Completed a shared couple goal!',
          size: 'big',
          category: target.category,
          unlockedAt: new Date().toISOString(),
          icon: '🏆',
        };
        nextAchievements = [goalAch, ...nextAchievements];
      }

      commit({
        ...prev,
        sharedGoals: prev.sharedGoals.map((g) => (g.id === goalId ? { ...g, completed: nowDone, completedAt } : g)),
        sharedAchievements: nextAchievements,
      });

      if (nowDone) {
        bumpCoupleStreak();
        celebrateShared('goal', `Couple Goal Crushed: ${target.title}`, 'Celebrate this big win together! 🥂', target.xpReward);
      }

      void Promise.all([
        updateGoalCompleted(goalId, nowDone, completedAt),
        goalAch ? insertSharedAchievement(prev.couple.id, userId, goalAch) : Promise.resolve({ error: null }),
      ]).then((res) => {
        const failed = res.find((r) => r.error);
        if (failed?.error) {
          setCoupleError(failed.error);
          void loadAll(userId, { silent: true });
        }
      });
    },
    [userId, commit, bumpCoupleStreak, celebrateShared, loadAll]
  );

  const deleteSharedGoal = useCallback(
    (id: string) => {
      if (!userId) return;
      commit({ ...stateRef.current, sharedGoals: stateRef.current.sharedGoals.filter((g) => g.id !== id) });
      void removeGoal(id).then(({ error }) => {
        if (error) {
          setCoupleError(error);
          void loadAll(userId, { silent: true });
        }
      });
    },
    [userId, commit, loadAll]
  );

  // Shared achievements
  const addSharedAchievement = useCallback(
    (input: {
      title: string;
      description: string;
      size: AchievementSize;
      category: Category;
      icon: string;
    }) => {
      const couple = stateRef.current.couple;
      if (!userId || !couple) return;
      const entry: AchievementEntry = {
        id: crypto.randomUUID(),
        ownerId: userId,
        coupleId: couple.id,
        ...input,
        unlockedAt: new Date().toISOString(),
      };
      commit({ ...stateRef.current, sharedAchievements: [entry, ...stateRef.current.sharedAchievements] });
      bumpCoupleStreak();
      celebrateShared(
        input.size === 'big' ? 'achievement' : 'task',
        `Shared Win: ${input.title}`,
        'So proud of what you two accomplished!',
        input.size === 'big' ? 75 : 30
      );
      void insertSharedAchievement(couple.id, userId, entry).then(({ error }) => {
        if (error) {
          setCoupleError(error);
          void loadAll(userId, { silent: true });
        }
      });
    },
    [userId, commit, bumpCoupleStreak, celebrateShared, loadAll]
  );

  const deleteSharedAchievement = useCallback(
    (id: string) => {
      if (!userId) return;
      commit({
        ...stateRef.current,
        sharedAchievements: stateRef.current.sharedAchievements.filter((a) => a.id !== id),
      });
      void removeAchievement(id).then(({ error }) => {
        if (error) {
          setCoupleError(error);
          void loadAll(userId, { silent: true });
        }
      });
    },
    [userId, commit, loadAll]
  );

  // Cheers
  const sendCheer = useCallback(
    (targetType: CheerTargetType, targetId: string, emoji: string, message?: string) => {
      const couple = stateRef.current.couple;
      if (!userId || !couple) return;
      const prev = stateRef.current;
      const existing = prev.cheers.find(
        (c) => c.senderId === userId && c.targetType === targetType && c.targetId === targetId
      );
      const cheer: CheerItem = {
        id: existing?.id ?? crypto.randomUUID(),
        coupleId: couple.id,
        senderId: userId,
        targetType,
        targetId,
        emoji,
        message: message?.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      const nextCheers = existing
        ? prev.cheers.map((c) => (c.id === existing.id ? cheer : c))
        : [cheer, ...prev.cheers];
      commit({ ...prev, cheers: nextCheers });
      playTaskCompleteSound(soundEnabled);
      void upsertCheer(couple.id, userId, cheer).then(({ error }) => {
        if (error) {
          setCoupleError(error);
          void loadAll(userId, { silent: true });
        }
      });
    },
    [userId, commit, soundEnabled, loadAll]
  );

  const deleteCheer = useCallback(
    (id: string) => {
      if (!userId) return;
      commit({ ...stateRef.current, cheers: stateRef.current.cheers.filter((c) => c.id !== id) });
      void removeCheer(id).then(({ error }) => {
        if (error) {
          setCoupleError(error);
          void loadAll(userId, { silent: true });
        }
      });
    },
    [userId, commit, loadAll]
  );

  const active = userId ? state : EMPTY_COUPLE_STATE;
  const grantedCount = (Object.values(active.partnerGrants).filter(Boolean) as boolean[]).length;

  return {
    ...active,
    grantedCount,
    loading: userId ? loading : false,
    partnerLoading: userId ? partnerLoading : false,
    coupleError: userId ? coupleError : null,
    clearCoupleError: () => setCoupleError(null),
    reloadCouple: () => (userId ? loadAll(userId) : Promise.resolve()),
    generateInvite,
    cancelInvite,
    acceptInviteCode,
    unlink,
    updateCoupleInfo,
    toggleMyGrant,
    addSharedTask,
    toggleSharedTask,
    deleteSharedTask,
    addSharedGoal,
    toggleSharedMilestone,
    toggleSharedGoalComplete,
    deleteSharedGoal,
    addSharedAchievement,
    deleteSharedAchievement,
    sendCheer,
    deleteCheer,
    bumpCoupleStreak,
  };
}
