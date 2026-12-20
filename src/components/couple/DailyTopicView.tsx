import { Check, ChevronDown, ChevronUp, MessageCircleHeart, Save } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getDailyTopic } from '../../content/coupleContent';
import type { TopicLog } from '../../types';
import { getTodayStr } from '../../utils/notifications';

interface DailyTopicViewProps {
  coupleId: string;
  topicLogs: TopicLog[];
  onSaveTopicLog: (entry: {
    topicDate: string;
    topicId: string;
    topicPrompt: string;
    discussed: boolean;
    sharedNote?: string;
  }) => Promise<void>;
}

export function DailyTopicView({ coupleId, topicLogs, onSaveTopicLog }: DailyTopicViewProps) {
  const today = getTodayStr();
  const topic = useMemo(() => getDailyTopic(coupleId, today), [coupleId, today]);
  const todayLog = topicLogs.find((t) => t.topicDate === today);

  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);
  const [showPast, setShowPast] = useState(false);

  const currentNote = noteDraft ?? todayLog?.sharedNote ?? '';
  const pastLogs = topicLogs.filter((t) => t.topicDate !== today && (t.discussed || t.sharedNote));

  const toggleDiscussed = async () => {
    await onSaveTopicLog({
      topicDate: today,
      topicId: topic.id,
      topicPrompt: topic.prompt,
      discussed: !todayLog?.discussed,
      sharedNote: currentNote,
    });
  };

  const saveNote = async () => {
    await onSaveTopicLog({
      topicDate: today,
      topicId: topic.id,
      topicPrompt: topic.prompt,
      discussed: Boolean(todayLog?.discussed),
      sharedNote: currentNote,
    });
    setNoteDraft(null);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-500 via-indigo-600 to-violet-600 p-6 text-white shadow-xl shadow-indigo-500/20 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold">
            <MessageCircleHeart className="h-3.5 w-3.5" />
            Today’s Topic · {topic.category}
          </span>
          <span className="text-[11px] font-bold text-indigo-100">{today}</span>
        </div>

        <h3 className="font-display text-2xl font-bold leading-snug">{topic.prompt}</h3>

        <div className="space-y-1.5 rounded-2xl bg-white/15 p-3.5 backdrop-blur-sm text-xs text-indigo-50">
          <p className="font-bold uppercase tracking-wider text-[10px] text-amber-200">Follow-up prompts</p>
          {topic.followUps.map((f) => (
            <p key={f}>• {f}</p>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void toggleDiscussed()}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition cursor-pointer ${
            todayLog?.discussed
              ? 'bg-emerald-400 text-emerald-950 shadow-md'
              : 'bg-white text-indigo-700 hover:bg-indigo-50 shadow-md'
          }`}
        >
          <Check className="h-4 w-4" />
          {todayLog?.discussed ? 'We talked about it! ✓' : 'Mark as talked about'}
        </button>
      </div>

      {/* Shared reflection note */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800 space-y-3">
        <label className="block font-display text-sm font-bold text-slate-900 dark:text-white">
          Shared Note / Takeaway (optional)
        </label>
        <textarea
          rows={3}
          maxLength={2000}
          value={currentNote}
          onChange={(e) => setNoteDraft(e.target.value)}
          placeholder="Jot down a sweet quote, decision, or laugh from your chat…"
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {savedToast ? 'Saved for both of you! ✨' : ''}
          </span>
          <button
            type="button"
            onClick={() => void saveNote()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            Save Note
          </button>
        </div>
      </div>

      {/* Past conversations */}
      {pastLogs.length > 0 && (
        <div className="rounded-3xl bg-white dark:bg-slate-900 p-5 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-800">
          <button
            type="button"
            onClick={() => setShowPast((v) => !v)}
            className="flex w-full items-center justify-between text-sm font-bold text-slate-900 dark:text-white cursor-pointer"
          >
            <span>Past Conversations ({pastLogs.length})</span>
            {showPast ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {showPast && (
            <div className="mt-3 space-y-2.5">
              {pastLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-1 text-xs"
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {log.topicDate} {log.discussed ? '· Discussed ✓' : ''}
                  </p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">{log.topicPrompt}</p>
                  {log.sharedNote && (
                    <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line">{log.sharedNote}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
