import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, CheckCircle2, Loader2, MessageSquareHeart, Plus, Send, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { ASK_CATEGORIES, ASK_QUESTION_TEMPLATES } from '../../content/coupleContent';
import type { AskTemplate } from '../../content/coupleContent';
import { buildSmartAskQuestionsFromTastes } from '../../content/tasteQuestions';
import type { TastePreferences } from '../../content/tasteQuestions';
import type { PartnerProfile, QuestionSet } from '../../types';

interface AskEachOtherViewProps {
  currentUserId: string | null;
  myTastes?: TastePreferences;
  partner: PartnerProfile;
  questionSets: QuestionSet[];
  onSendQuestionSet: (
    title: string,
    items: { prompt: string; authorAnswer: string }[]
  ) => Promise<{ error: string | null }>;
  onDeleteQuestionSet: (setId: string) => Promise<void>;
  onAnswerQuestion: (
    setId: string,
    itemId: string,
    answer: string
  ) => Promise<{
    data: { authorAnswer: string; isMatch: boolean; answeredAt: string; setCompleted: boolean } | null;
    error: string | null;
  }>;
  onToggleMatch: (setId: string, itemId: string, isMatch: boolean) => Promise<void>;
}

interface DraftQuestion {
  key: string;
  prompt: string;
  authorAnswer: string;
}

export function AskEachOtherView({
  currentUserId,
  myTastes,
  partner,
  questionSets,
  onSendQuestionSet,
  onDeleteQuestionSet,
  onAnswerQuestion,
  onToggleMatch,
}: AskEachOtherViewProps) {
  const incomingSets = questionSets.filter((s) => s.recipientId === currentUserId);
  const sentSets = questionSets.filter((s) => s.authorId === currentUserId);
  const pendingCount = incomingSets.reduce((sum, s) => sum + s.items.filter((i) => !i.answeredAt).length, 0);

  const [mode, setMode] = useState<'inbox' | 'compose'>(pendingCount > 0 ? 'inbox' : 'inbox');
  const [activeSetId, setActiveSetId] = useState<string | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [answerDraft, setAnswerDraft] = useState('');
  const [answering, setAnswering] = useState(false);

  // Composer state
  const [title, setTitle] = useState(`How well do you know me?`);
  const [filterCat, setFilterCat] = useState<AskTemplate['category']>('Favorites');
  const [drafts, setDrafts] = useState<DraftQuestion[]>([]);
  const [customPrompt, setCustomPrompt] = useState('');
  const [sending, setSending] = useState(false);
  const [composeError, setComposeError] = useState<string | null>(null);
  const smartPicks = buildSmartAskQuestionsFromTastes(myTastes);

  const addSmartPick = (pick: { prompt: string; authorAnswer: string }) => {
    setDrafts((prev) => {
      if (prev.some((d) => d.prompt === pick.prompt) || prev.length >= 10) return prev;
      return [...prev, { key: crypto.randomUUID(), prompt: pick.prompt, authorAnswer: pick.authorAnswer }];
    });
  };

  const addAllSmartPicks = () => {
    setDrafts((prev) => {
      const next = [...prev];
      for (const pick of smartPicks) {
        if (next.length >= 10) break;
        if (!next.some((d) => d.prompt === pick.prompt)) {
          next.push({ key: crypto.randomUUID(), prompt: pick.prompt, authorAnswer: pick.authorAnswer });
        }
      }
      return next;
    });
  };

  const activeSet = incomingSets.find((s) => s.id === activeSetId) ?? null;

  const openSet = (set: QuestionSet) => {
    const firstUnanswered = set.items.findIndex((i) => !i.answeredAt);
    setActiveSetId(set.id);
    setActiveIdx(firstUnanswered >= 0 ? firstUnanswered : 0);
    setAnswerDraft('');
  };

  const handleLockAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSet) return;
    const item = activeSet.items[activeIdx];
    if (!item || !answerDraft.trim()) return;
    setAnswering(true);
    const res = await onAnswerQuestion(activeSet.id, item.id, answerDraft.trim());
    setAnswering(false);
    if (!res.error) setAnswerDraft('');
  };

  const toggleTemplate = (prompt: string) => {
    setDrafts((prev) => {
      if (prev.some((d) => d.prompt === prompt)) return prev.filter((d) => d.prompt !== prompt);
      if (prev.length >= 10) return prev;
      return [...prev, { key: crypto.randomUUID(), prompt, authorAnswer: '' }];
    });
  };

  const addCustom = () => {
    const p = customPrompt.trim();
    if (!p || drafts.length >= 10) return;
    setDrafts((prev) => [...prev, { key: crypto.randomUUID(), prompt: p, authorAnswer: '' }]);
    setCustomPrompt('');
  };

  const handleSendSet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (drafts.length === 0) return setComposeError('Pick or write at least one question!');
    if (drafts.some((d) => !d.authorAnswer.trim())) {
      return setComposeError('Write your real answer for every question so your spouse sees it after answering.');
    }
    setComposeError(null);
    setSending(true);
    const res = await onSendQuestionSet(title.trim() || 'How well do you know me?', drafts);
    setSending(false);
    if (res.error) return setComposeError(res.error);
    setDrafts([]);
    setTitle('How well do you know me?');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-pink-100 dark:bg-pink-950/60 text-pink-600 dark:text-pink-300">
            <MessageSquareHeart className="h-6 w-6" />
          </span>
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Ask Each Other
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pick questions + your real answers. Your spouse sees the truth immediately after answering!
            </p>
          </div>
        </div>
      </div>

      {/* Mode toggle */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white dark:bg-slate-900 p-1.5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800">
        <button
          type="button"
          onClick={() => {
            setMode('inbox');
            setActiveSetId(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition cursor-pointer ${
            mode === 'inbox'
              ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <span>For You</span>
          {pendingCount > 0 && (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                mode === 'inbox' ? 'bg-white/25 text-white' : 'bg-rose-500 text-white'
              }`}
            >
              {pendingCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setMode('compose')}
          className={`rounded-xl py-2.5 text-xs font-bold transition cursor-pointer ${
            mode === 'compose'
              ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Ask {partner.displayName.split(' ')[0]} ({sentSets.length})
        </button>
      </div>

      {mode === 'inbox' ? (
        activeSet ? (
          /* Interactive question-by-question player with instant reveal */
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setActiveSetId(null)}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              ← Back to all sets
            </button>

            <div className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {activeSet.title}
                </h4>
                <span className="rounded-full bg-pink-50 dark:bg-pink-950/50 px-2.5 py-0.5 text-[11px] font-bold text-pink-700 dark:text-pink-300">
                  {activeIdx + 1} / {activeSet.items.length}
                </span>
              </div>

              {(() => {
                const item = activeSet.items[activeIdx];
                if (!item) return null;
                const answered = item.answeredAt !== null;
                const hasNext = activeIdx < activeSet.items.length - 1;
                const score = activeSet.items.filter((i) => i.isMatch).length;
                return (
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="space-y-4"
                    >
                      <p className="font-display text-xl font-bold text-slate-900 dark:text-white">
                        {item.prompt}
                      </p>

                      {!answered ? (
                        <form onSubmit={(e) => void handleLockAnswer(e)} className="space-y-3">
                          <input
                            type="text"
                            maxLength={400}
                            value={answerDraft}
                            onChange={(e) => setAnswerDraft(e.target.value)}
                            placeholder={`Type what you think ${partner.displayName.split(' ')[0]}’s answer is…`}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-pink-400"
                          />
                          <button
                            type="submit"
                            disabled={!answerDraft.trim() || answering}
                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-fuchsia-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-pink-500/20 disabled:opacity-50 cursor-pointer"
                          >
                            {answering && <Loader2 className="h-4 w-4 animate-spin" />}
                            Lock in &amp; Reveal Answer
                          </button>
                          <p className="text-center text-[11px] text-slate-400">
                            {partner.displayName.split(' ')[0]}’s real answer stays hidden until you submit yours.
                          </p>
                        </form>
                      ) : (
                        <div className="space-y-3">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 p-3.5 ring-1 ring-indigo-200/70 dark:ring-indigo-900/60">
                              <p className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                                Your Answer
                              </p>
                              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                                {item.recipientAnswer}
                              </p>
                            </div>
                            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 p-3.5 ring-1 ring-emerald-200/70 dark:ring-emerald-900/60">
                              <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                                {partner.avatarEmoji} {partner.displayName.split(' ')[0]}’s Real Answer
                              </p>
                              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                                {item.authorAnswer}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 px-4 py-2.5">
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                              {item.isMatch ? '🎉 You knew it!' : 'Close? Wording can differ!'}
                            </span>
                            <button
                              type="button"
                              onClick={() => void onToggleMatch(activeSet.id, item.id, !item.isMatch)}
                              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                                item.isMatch
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 ring-1 ring-slate-200 dark:ring-slate-700 hover:bg-emerald-50'
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                              {item.isMatch ? 'Counted as right' : 'Count it as right!'}
                            </button>
                          </div>

                          {hasNext ? (
                            <button
                              type="button"
                              onClick={() => setActiveIdx((i) => i + 1)}
                              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-500 cursor-pointer"
                            >
                              Next Question
                              <ArrowRight className="h-4 w-4" />
                            </button>
                          ) : (
                            <div className="rounded-2xl bg-gradient-to-r from-amber-100 to-pink-100 dark:from-amber-950/40 dark:to-pink-950/40 p-4 text-center">
                              <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
                                Score: {score} / {activeSet.items.length} 🏆
                              </p>
                              <button
                                type="button"
                                onClick={() => setActiveSetId(null)}
                                className="mt-2 text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer"
                              >
                                Done — view all sets
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>
                );
              })()}

              {/* Progress dots */}
              <div className="flex justify-center gap-1.5 pt-2">
                {activeSet.items.map((it, idx) => (
                  <button
                    key={it.id}
                    type="button"
                    aria-label={`Question ${idx + 1}`}
                    onClick={() => setActiveIdx(idx)}
                    className={`h-2 rounded-full transition cursor-pointer ${
                      idx === activeIdx
                        ? 'w-6 bg-pink-500'
                        : it.answeredAt
                          ? it.isMatch
                            ? 'w-2 bg-emerald-500'
                            : 'w-2 bg-amber-400'
                          : 'w-2 bg-slate-300 dark:bg-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : incomingSets.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-slate-900 p-10 text-center ring-1 ring-slate-200/70 dark:ring-slate-800">
            <p className="font-display text-base font-bold text-slate-900 dark:text-white">
              No questions waiting yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Ask {partner.displayName} to send you a set — or go first and send them one!
            </p>
            <button
              type="button"
              onClick={() => setMode('compose')}
              className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 cursor-pointer"
            >
              Ask {partner.displayName.split(' ')[0]} →
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {incomingSets.map((set) => {
              const answered = set.items.filter((i) => i.answeredAt).length;
              const matches = set.items.filter((i) => i.isMatch).length;
              const done = answered === set.items.length && set.items.length > 0;
              return (
                <button
                  key={set.id}
                  type="button"
                  onClick={() => openSet(set)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl bg-white dark:bg-slate-900 p-4 text-left shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 hover:ring-pink-300 dark:hover:ring-pink-800 transition cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{set.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      From {partner.avatarEmoji} {partner.displayName} ·{' '}
                      {done ? `Completed · ${matches}/${set.items.length} right` : `${answered}/${set.items.length} answered`}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
                      done
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-500 text-white'
                    }`}
                  >
                    {done ? 'Review' : 'Answer now'}
                  </span>
                </button>
              );
            })}
          </div>
        )
      ) : (
        /* Compose & Sent sets */
        <div className="space-y-5">
          <form
            onSubmit={(e) => void handleSendSet(e)}
            className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-4"
          >
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Quiz Title
              </label>
              <input
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>

            {/* Smart Picks from Onboarding Taste Profile */}
            {smartPicks.length > 0 && (
              <div className="rounded-2xl bg-gradient-to-r from-violet-50 to-pink-50 dark:from-violet-950/40 dark:to-pink-950/30 p-3.5 ring-1 ring-violet-200/70 dark:ring-violet-800/60 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-violet-900 dark:text-violet-200">
                    ✨ Smart Picks from Your Profile (pre-filled with your real answers!)
                  </p>
                  <button
                    type="button"
                    onClick={addAllSmartPicks}
                    className="rounded-full bg-violet-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-violet-500 cursor-pointer"
                  >
                    Add all
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {smartPicks.map((sp) => {
                    const added = drafts.some((d) => d.prompt === sp.prompt);
                    return (
                      <button
                        key={sp.prompt}
                        type="button"
                        onClick={() => addSmartPick(sp)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ring-1 ${
                          added
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 ring-emerald-300'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 ring-violet-200 dark:ring-violet-800 hover:bg-violet-100'
                        }`}
                      >
                        {added ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                        <span>{sp.prompt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Template bank */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Tap questions to add ({drafts.length}/10):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ASK_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCat(cat)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                      filterCat === cat
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2 max-h-48 overflow-y-auto pr-1">
                {ASK_QUESTION_TEMPLATES.filter((t) => t.category === filterCat).map((t) => {
                  const picked = drafts.some((d) => d.prompt === t.prompt);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTemplate(t.prompt)}
                      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ring-1 ${
                        picked
                          ? 'bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-200 ring-pink-400'
                          : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 ring-slate-200/70 dark:ring-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{t.prompt}</span>
                      {picked ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Plus className="h-3.5 w-3.5 shrink-0 opacity-50" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom question */}
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={300}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustom();
                  }
                }}
                placeholder="Or write your own custom question…"
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none"
              />
              <button
                type="button"
                onClick={addCustom}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-200 dark:bg-slate-700 px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            {/* Drafted questions with author's real answer */}
            {drafts.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Now write your real answers (hidden from {partner.displayName.split(' ')[0]} until they guess!):
                </p>
                {drafts.map((d, idx) => (
                  <div
                    key={d.key}
                    className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3 space-y-2 ring-1 ring-slate-200/70 dark:ring-slate-700"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        {idx + 1}. {d.prompt}
                      </p>
                      <button
                        type="button"
                        onClick={() => setDrafts((prev) => prev.filter((x) => x.key !== d.key))}
                        className="text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={400}
                      value={d.authorAnswer}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((x) => (x.key === d.key ? { ...x, authorAnswer: e.target.value } : x))
                        )
                      }
                      placeholder="Your real answer…"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-pink-400"
                    />
                  </div>
                ))}
              </div>
            )}

            {composeError && <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{composeError}</p>}

            <button
              type="submit"
              disabled={sending || drafts.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/20 disabled:opacity-50 cursor-pointer"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send {drafts.length > 0 ? `${drafts.length} Question${drafts.length > 1 ? 's' : ''}` : 'Questions'} to {partner.displayName.split(' ')[0]}
            </button>
          </form>

          {/* Sent sets */}
          {sentSets.length > 0 && (
            <div className="space-y-3">
              <h4 className="font-display text-sm font-bold text-slate-700 dark:text-slate-200">
                Sets you sent
              </h4>
              {sentSets.map((set) => {
                const answered = set.items.filter((i) => i.answeredAt).length;
                const matches = set.items.filter((i) => i.isMatch).length;
                return (
                  <div
                    key={set.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 p-4 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">{set.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {answered}/{set.items.length} answered
                          {answered > 0 ? ` · ${matches} matched so far` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteQuestionSet(set.id)}
                        aria-label="Delete question set"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {set.items.map((it) => (
                        <div
                          key={it.id}
                          className="rounded-xl bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs space-y-0.5"
                        >
                          <p className="font-bold text-slate-800 dark:text-slate-100">{it.prompt}</p>
                          <p className="text-slate-500 dark:text-slate-400">
                            Your answer: <span className="font-semibold text-slate-700 dark:text-slate-200">{it.authorAnswer}</span>
                          </p>
                          {it.answeredAt ? (
                            <p className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {partner.displayName.split(' ')[0]}: {it.recipientAnswer}
                              {it.isMatch ? ' (Match! 🎉)' : ''}
                            </p>
                          ) : (
                            <p className="text-[11px] italic text-slate-400">Waiting for answer…</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
