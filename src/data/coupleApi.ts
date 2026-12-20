import type { TastePreferences } from '../content/tasteQuestions';
import { supabase } from '../lib/supabase';
import type {
  AccessGrantMap,
  AchievementEntry,
  AchievementSize,
  ActivityBlock,
  Category,
  CheerItem,
  CheerTargetType,
  CoupleInfo,
  CoupleInvite,
  GoalItem,
  GoalMilestone,
  PartnerProfile,
  PartnerSpaceData,
  Priority,
  ShareSection,
  TaskItem,
  TaskScope,
} from '../types';

export const EMPTY_GRANTS: AccessGrantMap = {
  activities: false,
  tasks: false,
  goals: false,
  achievements: false,
};

export interface CoupleContextPayload {
  couple: CoupleInfo | null;
  partner: PartnerProfile | null;
  pendingInvite: CoupleInvite | null;
  myGrants: AccessGrantMap;
  partnerGrants: AccessGrantMap;
  sharedTasks: TaskItem[];
  sharedGoals: GoalItem[];
  sharedAchievements: AchievementEntry[];
  cheers: CheerItem[];
}

interface ActivityRow {
  id: string;
  owner_id: string;
  title: string;
  date: string;
  start_time: string;
  end_time: string;
  category: Category;
  completed: boolean;
  notes: string | null;
}

interface TaskRow {
  id: string;
  owner_id: string;
  couple_id: string | null;
  title: string;
  scope: TaskScope;
  due_date: string;
  due_time: string | null;
  priority: Priority;
  category: Category;
  completed: boolean;
  completed_at: string | null;
  xp_reward: number;
}

interface MilestoneRow {
  id: string;
  title: string;
  completed: boolean;
  position: number;
}

interface GoalRow {
  id: string;
  owner_id: string;
  couple_id: string | null;
  title: string;
  description: string | null;
  category: Category;
  timeframe: 'short-term' | 'long-term';
  target_date: string;
  completed: boolean;
  completed_at: string | null;
  xp_reward: number;
  goal_milestones: MilestoneRow[] | null;
}

interface AchievementRow {
  id: string;
  owner_id: string;
  couple_id: string | null;
  title: string;
  description: string;
  size: AchievementSize;
  category: Category;
  icon: string;
  is_auto_badge: boolean;
  badge_key: string | null;
  unlocked_at: string;
}

interface CheerRow {
  id: string;
  couple_id: string;
  sender_id: string;
  target_type: CheerTargetType;
  target_id: string;
  emoji: string;
  message: string | null;
  created_at: string;
}

interface GrantRow {
  granter_id: string;
  grantee_id: string;
  section: ShareSection;
  enabled: boolean;
}

function normalizeTime(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  return value.slice(0, 5);
}

function dbTime(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.slice(0, 5);
}

function mapActivity(row: ActivityRow): ActivityBlock {
  return {
    id: row.id,
    title: row.title,
    date: row.date,
    startTime: normalizeTime(row.start_time) || '09:00',
    endTime: normalizeTime(row.end_time) || '10:00',
    category: row.category,
    completed: row.completed,
    notes: row.notes ?? undefined,
  };
}

function mapTask(row: TaskRow): TaskItem {
  return {
    id: row.id,
    ownerId: row.owner_id,
    coupleId: row.couple_id ?? undefined,
    title: row.title,
    scope: row.scope,
    dueDate: row.due_date,
    dueTime: normalizeTime(row.due_time),
    priority: row.priority,
    category: row.category,
    completed: row.completed,
    completedAt: row.completed_at ?? undefined,
    xpReward: row.xp_reward,
  };
}

function mapGoal(row: GoalRow): GoalItem {
  const milestones: GoalMilestone[] = [...(row.goal_milestones ?? [])]
    .sort((a, b) => a.position - b.position)
    .map((m) => ({
      id: m.id,
      title: m.title,
      completed: m.completed,
    }));

  return {
    id: row.id,
    ownerId: row.owner_id,
    coupleId: row.couple_id ?? undefined,
    title: row.title,
    description: row.description ?? undefined,
    category: row.category,
    timeframe: row.timeframe,
    targetDate: row.target_date,
    milestones,
    completed: row.completed,
    completedAt: row.completed_at ?? undefined,
    xpReward: row.xp_reward,
  };
}

function mapAchievement(row: AchievementRow): AchievementEntry {
  return {
    id: row.id,
    ownerId: row.owner_id,
    coupleId: row.couple_id ?? undefined,
    title: row.title,
    description: row.description,
    size: row.size,
    category: row.category,
    unlockedAt: row.unlocked_at,
    icon: row.icon,
    isAutoBadge: row.is_auto_badge,
    badgeKey: row.badge_key ?? undefined,
  };
}

function mapCheer(row: CheerRow): CheerItem {
  return {
    id: row.id,
    coupleId: row.couple_id,
    senderId: row.sender_id,
    targetType: row.target_type,
    targetId: row.target_id,
    emoji: row.emoji,
    message: row.message ?? undefined,
    createdAt: row.created_at,
  };
}

export async function fetchCoupleContext(userId: string): Promise<CoupleContextPayload> {
  const { data: myMember, error: memberErr } = await supabase
    .from('couple_members')
    .select('couple_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (memberErr) throw new Error(memberErr.message);

  // Unpaired: check if the user has an active outgoing invite
  if (!myMember?.couple_id) {
    const { data: inviteRow } = await supabase
      .from('couple_invites')
      .select('code, expires_at')
      .eq('inviter_id', userId)
      .is('accepted_at', null)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    return {
      couple: null,
      partner: null,
      pendingInvite: inviteRow ? { code: inviteRow.code, expiresAt: inviteRow.expires_at } : null,
      myGrants: { ...EMPTY_GRANTS },
      partnerGrants: { ...EMPTY_GRANTS },
      sharedTasks: [],
      sharedGoals: [],
      sharedAchievements: [],
      cheers: [],
    };
  }

  const coupleId = myMember.couple_id as string;

  const [coupleRes, membersRes, grantsRes, tasksRes, goalsRes, achRes, cheersRes] = await Promise.all([
    supabase
      .from('couples')
      .select('id, name, anniversary_date, streak, last_active_date, created_at')
      .eq('id', coupleId)
      .maybeSingle(),
    supabase
      .from('couple_members')
      .select('user_id')
      .eq('couple_id', coupleId),
    supabase
      .from('access_grants')
      .select('granter_id, grantee_id, section, enabled')
      .eq('couple_id', coupleId),
    supabase
      .from('tasks')
      .select('id, owner_id, couple_id, title, scope, due_date, due_time, priority, category, completed, completed_at, xp_reward')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false }),
    supabase
      .from('goals')
      .select(
        'id, owner_id, couple_id, title, description, category, timeframe, target_date, completed, completed_at, xp_reward, goal_milestones(id, title, completed, position)'
      )
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false }),
    supabase
      .from('achievements')
      .select('id, owner_id, couple_id, title, description, size, category, icon, is_auto_badge, badge_key, unlocked_at')
      .eq('couple_id', coupleId)
      .order('unlocked_at', { ascending: false }),
    supabase
      .from('cheers')
      .select('id, couple_id, sender_id, target_type, target_id, emoji, message, created_at')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false }),
  ]);

  const firstErr =
    coupleRes.error ||
    membersRes.error ||
    grantsRes.error ||
    tasksRes.error ||
    goalsRes.error ||
    achRes.error ||
    cheersRes.error;
  if (firstErr) throw new Error(firstErr.message);

  const partnerMember = (membersRes.data ?? []).find((m) => m.user_id !== userId);
  let partner: PartnerProfile | null = null;
  if (partnerMember?.user_id) {
    const [pRes, sRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, display_name, avatar_emoji, avatar_url, taste_preferences')
        .eq('id', partnerMember.user_id)
        .maybeSingle(),
      supabase
        .from('user_stats')
        .select('level, streak')
        .eq('user_id', partnerMember.user_id)
        .maybeSingle(),
    ]);
    if (pRes.data) {
      partner = {
        id: pRes.data.id,
        displayName: pRes.data.display_name,
        avatarEmoji: pRes.data.avatar_emoji,
        avatarUrl: pRes.data.avatar_url ?? undefined,
        tastePreferences: (pRes.data.taste_preferences as TastePreferences | null) ?? undefined,
        level: sRes.data?.level ?? undefined,
        streak: sRes.data?.streak ?? undefined,
      };
    }
  }

  const myGrants: AccessGrantMap = { ...EMPTY_GRANTS };
  const partnerGrants: AccessGrantMap = { ...EMPTY_GRANTS };
  for (const g of (grantsRes.data as GrantRow[]) ?? []) {
    if (g.granter_id === userId) myGrants[g.section] = g.enabled;
    if (g.grantee_id === userId) partnerGrants[g.section] = g.enabled;
  }

  const cRow = coupleRes.data;
  const couple: CoupleInfo | null = cRow
    ? {
        id: cRow.id,
        name: cRow.name ?? undefined,
        anniversaryDate: cRow.anniversary_date ?? undefined,
        streak: cRow.streak,
        lastActiveDate: cRow.last_active_date ?? undefined,
        createdAt: cRow.created_at,
      }
    : null;

  return {
    couple,
    partner,
    pendingInvite: null,
    myGrants,
    partnerGrants,
    sharedTasks: ((tasksRes.data as TaskRow[]) ?? []).map(mapTask),
    sharedGoals: ((goalsRes.data as GoalRow[]) ?? []).map(mapGoal),
    sharedAchievements: ((achRes.data as AchievementRow[]) ?? []).map(mapAchievement),
    cheers: ((cheersRes.data as CheerRow[]) ?? []).map(mapCheer),
  };
}

export async function fetchPartnerSpace(
  partnerId: string,
  granted: AccessGrantMap
): Promise<PartnerSpaceData> {
  const [actRes, taskRes, goalRes, achRes] = await Promise.all([
    granted.activities
      ? supabase
          .from('activities')
          .select('id, owner_id, title, date, start_time, end_time, category, completed, notes')
          .eq('owner_id', partnerId)
          .order('date', { ascending: false })
          .order('start_time', { ascending: true })
          .limit(50)
      : Promise.resolve({ data: [] as ActivityRow[], error: null }),
    granted.tasks
      ? supabase
          .from('tasks')
          .select('id, owner_id, couple_id, title, scope, due_date, due_time, priority, category, completed, completed_at, xp_reward')
          .eq('owner_id', partnerId)
          .is('couple_id', null)
          .order('created_at', { ascending: false })
          .limit(60)
      : Promise.resolve({ data: [] as TaskRow[], error: null }),
    granted.goals
      ? supabase
          .from('goals')
          .select(
            'id, owner_id, couple_id, title, description, category, timeframe, target_date, completed, completed_at, xp_reward, goal_milestones(id, title, completed, position)'
          )
          .eq('owner_id', partnerId)
          .is('couple_id', null)
          .order('created_at', { ascending: false })
          .limit(40)
      : Promise.resolve({ data: [] as GoalRow[], error: null }),
    granted.achievements
      ? supabase
          .from('achievements')
          .select('id, owner_id, couple_id, title, description, size, category, icon, is_auto_badge, badge_key, unlocked_at')
          .eq('owner_id', partnerId)
          .is('couple_id', null)
          .order('unlocked_at', { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [] as AchievementRow[], error: null }),
  ]);

  const err = actRes.error || taskRes.error || goalRes.error || achRes.error;
  if (err) throw new Error(err.message);

  return {
    activities: ((actRes.data as ActivityRow[]) ?? []).map(mapActivity),
    tasks: ((taskRes.data as TaskRow[]) ?? []).map(mapTask),
    goals: ((goalRes.data as GoalRow[]) ?? []).map(mapGoal),
    achievements: ((achRes.data as AchievementRow[]) ?? []).map(mapAchievement),
  };
}

// ---------------------------------------------------------------------------
// Pairing RPCs
// ---------------------------------------------------------------------------
export async function createCoupleInvite(): Promise<{ invite: CoupleInvite | null; error: string | null }> {
  const { data, error } = await supabase.rpc('create_couple_invite');
  if (error) return { invite: null, error: error.message };
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.code) return { invite: null, error: 'Could not generate invite code.' };
  return { invite: { code: row.code, expiresAt: row.expires_at }, error: null };
}

export async function cancelCoupleInvite(userId: string): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('couple_invites')
    .delete()
    .eq('inviter_id', userId)
    .is('accepted_at', null);
  return { error: error ? error.message : null };
}

export async function previewCoupleInvite(
  code: string
): Promise<{
  inviter: { name: string; avatar: string; avatarUrl?: string; expiresAt: string } | null;
  error: string | null;
}> {
  const { data, error } = await supabase.rpc('preview_couple_invite', { p_code: code });
  if (error) return { inviter: null, error: error.message };
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return { inviter: null, error: null };
  return {
    inviter: {
      name: row.inviter_name,
      avatar: row.inviter_avatar,
      avatarUrl: row.inviter_avatar_url ?? undefined,
      expiresAt: row.expires_at,
    },
    error: null,
  };
}

export async function acceptCoupleInvite(code: string): Promise<{ coupleId: string | null; error: string | null }> {
  const { data, error } = await supabase.rpc('accept_couple_invite', { p_code: code });
  if (error) return { coupleId: null, error: error.message };
  return { coupleId: (data as string) ?? null, error: null };
}

export async function unlinkCouple(): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc('unlink_couple');
  return { error: error ? error.message : null };
}

// ---------------------------------------------------------------------------
// Couple details & privacy grants
// ---------------------------------------------------------------------------
export async function updateCoupleDetails(
  coupleId: string,
  patch: { name?: string | null; anniversaryDate?: string | null; streak?: number; lastActiveDate?: string }
): Promise<{ error: string | null }> {
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.anniversaryDate !== undefined) row.anniversary_date = patch.anniversaryDate;
  if (patch.streak !== undefined) row.streak = patch.streak;
  if (patch.lastActiveDate !== undefined) row.last_active_date = patch.lastActiveDate;

  const { error } = await supabase.from('couples').update(row).eq('id', coupleId);
  return { error: error ? error.message : null };
}

export async function setAccessGrant(
  coupleId: string,
  granterId: string,
  granteeId: string,
  section: ShareSection,
  enabled: boolean
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('access_grants').upsert(
    {
      couple_id: coupleId,
      granter_id: granterId,
      grantee_id: granteeId,
      section,
      enabled,
    },
    { onConflict: 'granter_id,grantee_id,section' }
  );
  return { error: error ? error.message : null };
}

// ---------------------------------------------------------------------------
// Shared tasks / goals / achievements
// ---------------------------------------------------------------------------
export async function insertSharedTask(
  coupleId: string,
  ownerId: string,
  task: TaskItem
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('tasks').insert({
    id: task.id,
    owner_id: ownerId,
    couple_id: coupleId,
    title: task.title,
    scope: task.scope,
    due_date: task.dueDate,
    due_time: dbTime(task.dueTime),
    priority: task.priority,
    category: task.category,
    completed: task.completed,
    completed_at: task.completedAt ?? null,
    xp_reward: task.xpReward,
  });
  return { error: error ? error.message : null };
}

export async function insertSharedGoalWithMilestones(
  coupleId: string,
  ownerId: string,
  goal: GoalItem
): Promise<{ error: string | null }> {
  const { error: goalErr } = await supabase.from('goals').insert({
    id: goal.id,
    owner_id: ownerId,
    couple_id: coupleId,
    title: goal.title,
    description: goal.description ?? null,
    category: goal.category,
    timeframe: goal.timeframe,
    target_date: goal.targetDate,
    completed: goal.completed,
    completed_at: goal.completedAt ?? null,
    xp_reward: goal.xpReward,
  });
  if (goalErr) return { error: goalErr.message };

  if (goal.milestones.length > 0) {
    const { error: msErr } = await supabase.from('goal_milestones').insert(
      goal.milestones.map((m, idx) => ({
        id: m.id,
        goal_id: goal.id,
        title: m.title,
        completed: m.completed,
        position: idx,
      }))
    );
    if (msErr) return { error: msErr.message };
  }
  return { error: null };
}

export async function insertSharedAchievement(
  coupleId: string,
  ownerId: string,
  achievement: AchievementEntry
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('achievements').insert({
    id: achievement.id,
    owner_id: ownerId,
    couple_id: coupleId,
    title: achievement.title,
    description: achievement.description,
    size: achievement.size,
    category: achievement.category,
    icon: achievement.icon,
    is_auto_badge: Boolean(achievement.isAutoBadge),
    badge_key: achievement.badgeKey ?? null,
    unlocked_at: achievement.unlockedAt,
  });
  return { error: error ? error.message : null };
}

// ---------------------------------------------------------------------------
// Cheers
// ---------------------------------------------------------------------------
export async function upsertCheer(
  coupleId: string,
  senderId: string,
  cheer: CheerItem
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('cheers').upsert(
    {
      id: cheer.id,
      couple_id: coupleId,
      sender_id: senderId,
      target_type: cheer.targetType,
      target_id: cheer.targetId,
      emoji: cheer.emoji,
      message: cheer.message ?? null,
    },
    { onConflict: 'sender_id,target_type,target_id' }
  );
  return { error: error ? error.message : null };
}

export async function removeCheer(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('cheers').delete().eq('id', id);
  return { error: error ? error.message : null };
}
