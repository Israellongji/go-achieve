import { buildDefaultPlannerDays } from '../content/coupleContent';
import type { CoupleBadgeDef } from '../content/coupleContent';
import { supabase } from '../lib/supabase';
import type {
  CouplePlannerDay,
  DailyQuizSubmission,
  LoveNote,
  PlannerThemeKey,
  PrayerPoint,
  QuestionItem,
  QuestionSet,
  TopicLog,
} from '../types';

export interface EngagementBundle {
  quizSubmissions: DailyQuizSubmission[];
  partnerSubmittedToday: boolean;
  questionSets: QuestionSet[];
  topicLogs: TopicLog[];
  plannerDays: CouplePlannerDay[];
  prayerPoints: PrayerPoint[];
  loveNotes: LoveNote[];
}

interface QuizRow {
  id: string;
  couple_id: string;
  quiz_date: string;
  user_id: string;
  answers: Record<string, number>;
  submitted_at: string;
}

interface SetRow {
  id: string;
  couple_id: string;
  author_id: string;
  recipient_id: string;
  title: string;
  created_at: string;
  completed_at: string | null;
}

interface ItemRpcRow {
  id: string;
  set_id: string;
  position: number;
  prompt: string;
  author_answer: string | null;
  recipient_answer: string | null;
  is_match: boolean | null;
  answered_at: string | null;
}

interface TopicRow {
  id: string;
  couple_id: string;
  topic_date: string;
  topic_id: string;
  topic_prompt: string;
  discussed: boolean;
  discussed_at: string | null;
  shared_note: string | null;
  updated_by: string | null;
  updated_at: string;
}

interface PlannerRow {
  id: string;
  couple_id: string;
  day_of_week: number;
  label: string;
  emoji: string;
  theme_key: PlannerThemeKey;
  planned_time: string | null;
  notes: string | null;
}

interface PrayerRow {
  id: string;
  couple_id: string;
  created_by: string;
  title: string;
  notes: string | null;
  answered: boolean;
  answered_at: string | null;
  answered_note: string | null;
  created_at: string;
}

interface LoveNoteRow {
  id: string;
  couple_id: string;
  sender_id: string;
  emoji: string;
  message: string;
  read_at: string | null;
  created_at: string;
}

function normalizeTime(v: string | null | undefined): string | undefined {
  if (!v) return undefined;
  return v.slice(0, 5);
}

function mapQuiz(r: QuizRow): DailyQuizSubmission {
  return {
    id: r.id,
    coupleId: r.couple_id,
    quizDate: r.quiz_date,
    userId: r.user_id,
    answers: r.answers || {},
    submittedAt: r.submitted_at,
  };
}

function mapItem(r: ItemRpcRow): QuestionItem {
  return {
    id: r.id,
    setId: r.set_id,
    position: r.position,
    prompt: r.prompt,
    authorAnswer: r.author_answer,
    recipientAnswer: r.recipient_answer,
    isMatch: r.is_match,
    answeredAt: r.answered_at,
  };
}

function mapTopic(r: TopicRow): TopicLog {
  return {
    id: r.id,
    coupleId: r.couple_id,
    topicDate: r.topic_date,
    topicId: r.topic_id,
    topicPrompt: r.topic_prompt,
    discussed: r.discussed,
    discussedAt: r.discussed_at ?? undefined,
    sharedNote: r.shared_note ?? undefined,
    updatedBy: r.updated_by ?? undefined,
    updatedAt: r.updated_at,
  };
}

function mapPlanner(r: PlannerRow): CouplePlannerDay {
  return {
    id: r.id,
    coupleId: r.couple_id,
    dayOfWeek: r.day_of_week,
    label: r.label,
    emoji: r.emoji,
    themeKey: r.theme_key,
    plannedTime: normalizeTime(r.planned_time),
    notes: r.notes ?? undefined,
  };
}

function mapPrayer(r: PrayerRow): PrayerPoint {
  return {
    id: r.id,
    coupleId: r.couple_id,
    createdBy: r.created_by,
    title: r.title,
    notes: r.notes ?? undefined,
    answered: r.answered,
    answeredAt: r.answered_at ?? undefined,
    answeredNote: r.answered_note ?? undefined,
    createdAt: r.created_at,
  };
}

function mapNote(r: LoveNoteRow): LoveNote {
  return {
    id: r.id,
    coupleId: r.couple_id,
    senderId: r.sender_id,
    emoji: r.emoji,
    message: r.message,
    readAt: r.read_at ?? undefined,
    createdAt: r.created_at,
  };
}

export async function fetchEngagementBundle(coupleId: string, todayStr: string): Promise<EngagementBundle> {
  const [quizRes, statusRes, setsRes, topicRes, plannerRes, prayerRes, noteRes] = await Promise.all([
    supabase
      .from('daily_quiz_answers')
      .select('id, couple_id, quiz_date, user_id, answers, submitted_at')
      .eq('couple_id', coupleId)
      .order('quiz_date', { ascending: false })
      .limit(30),
    supabase.rpc('get_daily_quiz_status', { p_quiz_date: todayStr }),
    supabase
      .from('question_sets')
      .select('id, couple_id, author_id, recipient_id, title, created_at, completed_at')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('topic_logs')
      .select('id, couple_id, topic_date, topic_id, topic_prompt, discussed, discussed_at, shared_note, updated_by, updated_at')
      .eq('couple_id', coupleId)
      .order('topic_date', { ascending: false })
      .limit(30),
    supabase
      .from('couple_planner_days')
      .select('id, couple_id, day_of_week, label, emoji, theme_key, planned_time, notes')
      .eq('couple_id', coupleId)
      .order('day_of_week', { ascending: true }),
    supabase
      .from('prayer_points')
      .select('id, couple_id, created_by, title, notes, answered, answered_at, answered_note, created_at')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false }),
    supabase
      .from('love_notes')
      .select('id, couple_id, sender_id, emoji, message, read_at, created_at')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  const firstErr =
    quizRes.error || setsRes.error || topicRes.error || plannerRes.error || prayerRes.error || noteRes.error;
  if (firstErr) throw new Error(firstErr.message);

  // Fetch items for each question set via cheat-proof RPC
  const rawSets = (setsRes.data as SetRow[]) ?? [];
  const itemResults = await Promise.all(
    rawSets.map((s) => supabase.rpc('get_question_set_items', { p_set_id: s.id }))
  );

  const questionSets: QuestionSet[] = rawSets.map((s, idx) => ({
    id: s.id,
    coupleId: s.couple_id,
    authorId: s.author_id,
    recipientId: s.recipient_id,
    title: s.title,
    createdAt: s.created_at,
    completedAt: s.completed_at,
    items: ((itemResults[idx].data as ItemRpcRow[]) ?? []).map(mapItem),
  }));

  // Auto-seed default weekly planner days on first visit
  let plannerDays = ((plannerRes.data as PlannerRow[]) ?? []).map(mapPlanner);
  if (plannerDays.length === 0) {
    const defaults = buildDefaultPlannerDays(coupleId);
    const { error: seedErr } = await supabase.from('couple_planner_days').upsert(
      defaults.map((d) => ({
        couple_id: coupleId,
        day_of_week: d.dayOfWeek,
        label: d.label,
        emoji: d.emoji,
        theme_key: d.themeKey,
        planned_time: d.plannedTime ?? null,
        notes: d.notes ?? null,
      })),
      { onConflict: 'couple_id,day_of_week', ignoreDuplicates: true }
    );
    if (!seedErr) {
      plannerDays = defaults;
    }
  }

  const statusRow = Array.isArray(statusRes.data) ? statusRes.data[0] : statusRes.data;

  return {
    quizSubmissions: ((quizRes.data as QuizRow[]) ?? []).map(mapQuiz),
    partnerSubmittedToday: Boolean(statusRow?.partner_submitted),
    questionSets,
    topicLogs: ((topicRes.data as TopicRow[]) ?? []).map(mapTopic),
    plannerDays,
    prayerPoints: ((prayerRes.data as PrayerRow[]) ?? []).map(mapPrayer),
    loveNotes: ((noteRes.data as LoveNoteRow[]) ?? []).map(mapNote),
  };
}

// ---------------------------------------------------------------------------
// Daily Quiz
// ---------------------------------------------------------------------------
export async function submitDailyQuiz(
  coupleId: string,
  userId: string,
  quizDate: string,
  answers: Record<string, number>
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('daily_quiz_answers').upsert(
    {
      couple_id: coupleId,
      quiz_date: quizDate,
      user_id: userId,
      answers,
      submitted_at: new Date().toISOString(),
    },
    { onConflict: 'couple_id,quiz_date,user_id' }
  );
  return { error: error ? error.message : null };
}

// ---------------------------------------------------------------------------
// Ask Each Other
// ---------------------------------------------------------------------------
export async function createQuestionSet(
  coupleId: string,
  authorId: string,
  recipientId: string,
  title: string,
  draftItems: { prompt: string; authorAnswer: string }[]
): Promise<{ setId: string | null; error: string | null }> {
  const setId = crypto.randomUUID();
  const { error: setErr } = await supabase.from('question_sets').insert({
    id: setId,
    couple_id: coupleId,
    author_id: authorId,
    recipient_id: recipientId,
    title: title.trim() || 'How well do you know me?',
  });
  if (setErr) return { setId: null, error: setErr.message };

  const { error: itemErr } = await supabase.from('question_items').insert(
    draftItems.map((it, position) => ({
      id: crypto.randomUUID(),
      set_id: setId,
      position,
      prompt: it.prompt.trim(),
      author_answer: it.authorAnswer.trim(),
    }))
  );
  if (itemErr) return { setId: null, error: itemErr.message };
  return { setId, error: null };
}

export async function removeQuestionSet(setId: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('question_sets').delete().eq('id', setId);
  return { error: error ? error.message : null };
}

export async function answerQuestionItemRpc(
  itemId: string,
  answer: string
): Promise<{
  data: { authorAnswer: string; isMatch: boolean; answeredAt: string; setCompleted: boolean } | null;
  error: string | null;
}> {
  const { data, error } = await supabase.rpc('answer_question_item', {
    p_item_id: itemId,
    p_answer: answer,
  });
  if (error) return { data: null, error: error.message };
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return { data: null, error: 'Could not save your answer.' };
  return {
    data: {
      authorAnswer: row.author_answer,
      isMatch: Boolean(row.is_match),
      answeredAt: row.answered_at,
      setCompleted: Boolean(row.set_completed),
    },
    error: null,
  };
}

export async function markQuestionMatchRpc(
  itemId: string,
  isMatch: boolean
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc('mark_question_match', {
    p_item_id: itemId,
    p_is_match: isMatch,
  });
  return { error: error ? error.message : null };
}

// ---------------------------------------------------------------------------
// Daily Discussion Topics
// ---------------------------------------------------------------------------
export async function upsertTopicLog(
  coupleId: string,
  userId: string,
  entry: {
    topicDate: string;
    topicId: string;
    topicPrompt: string;
    discussed: boolean;
    discussedAt?: string;
    sharedNote?: string;
  }
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('topic_logs').upsert(
    {
      couple_id: coupleId,
      topic_date: entry.topicDate,
      topic_id: entry.topicId,
      topic_prompt: entry.topicPrompt,
      discussed: entry.discussed,
      discussed_at: entry.discussed ? (entry.discussedAt ?? new Date().toISOString()) : null,
      shared_note: entry.sharedNote?.trim() || null,
      updated_by: userId,
    },
    { onConflict: 'couple_id,topic_date' }
  );
  return { error: error ? error.message : null };
}

// ---------------------------------------------------------------------------
// Weekly Couple Planner
// ---------------------------------------------------------------------------
export async function upsertPlannerDay(
  coupleId: string,
  day: CouplePlannerDay
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('couple_planner_days').upsert(
    {
      couple_id: coupleId,
      day_of_week: day.dayOfWeek,
      label: day.label.trim(),
      emoji: day.emoji || '✨',
      theme_key: day.themeKey,
      planned_time: day.plannedTime ? day.plannedTime.slice(0, 5) : null,
      notes: day.notes?.trim() || null,
    },
    { onConflict: 'couple_id,day_of_week' }
  );
  return { error: error ? error.message : null };
}

// ---------------------------------------------------------------------------
// Prayer Points
// ---------------------------------------------------------------------------
export async function insertPrayerPoint(point: PrayerPoint): Promise<{ error: string | null }> {
  const { error } = await supabase.from('prayer_points').insert({
    id: point.id,
    couple_id: point.coupleId,
    created_by: point.createdBy,
    title: point.title,
    notes: point.notes ?? null,
    answered: point.answered,
  });
  return { error: error ? error.message : null };
}

export async function updatePrayerAnswered(
  id: string,
  answered: boolean,
  answeredNote?: string
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('prayer_points')
    .update({
      answered,
      answered_at: answered ? new Date().toISOString() : null,
      answered_note: answered ? (answeredNote?.trim() || null) : null,
    })
    .eq('id', id);
  return { error: error ? error.message : null };
}

export async function removePrayerPoint(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('prayer_points').delete().eq('id', id);
  return { error: error ? error.message : null };
}

// ---------------------------------------------------------------------------
// Love Notes
// ---------------------------------------------------------------------------
export async function insertLoveNote(note: LoveNote): Promise<{ error: string | null }> {
  const { error } = await supabase.from('love_notes').insert({
    id: note.id,
    couple_id: note.coupleId,
    sender_id: note.senderId,
    emoji: note.emoji,
    message: note.message,
  });
  return { error: error ? error.message : null };
}

export async function markPartnerLoveNotesRead(
  coupleId: string,
  myUserId: string
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('love_notes')
    .update({ read_at: new Date().toISOString() })
    .eq('couple_id', coupleId)
    .neq('sender_id', myUserId)
    .is('read_at', null);
  return { error: error ? error.message : null };
}

export async function removeLoveNote(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('love_notes').delete().eq('id', id);
  return { error: error ? error.message : null };
}

// ---------------------------------------------------------------------------
// Couple Auto-Badges
// ---------------------------------------------------------------------------
export async function awardCoupleBadge(
  coupleId: string,
  ownerId: string,
  badge: CoupleBadgeDef
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('achievements').upsert(
    {
      id: crypto.randomUUID(),
      owner_id: ownerId,
      couple_id: coupleId,
      title: badge.title,
      description: badge.description,
      size: 'badge',
      category: 'personal',
      icon: badge.icon,
      is_auto_badge: true,
      badge_key: badge.key,
      unlocked_at: new Date().toISOString(),
    },
    { onConflict: 'couple_id,badge_key', ignoreDuplicates: true }
  );
  return { error: error ? error.message : null };
}
