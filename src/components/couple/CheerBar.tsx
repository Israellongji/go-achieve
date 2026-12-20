import { AnimatePresence, motion } from 'framer-motion';
import { Send, SmilePlus, X } from 'lucide-react';
import { useState } from 'react';
import type { CheerItem, CheerTargetType } from '../../types';

const CHEER_EMOJIS = ['🎉', '❤️', '🔥', '👏', '🙌'];

interface CheerBarProps {
  targetType: CheerTargetType;
  targetId: string;
  cheers: CheerItem[];
  currentUserId: string | null;
  partnerName: string;
  onSendCheer: (targetType: CheerTargetType, targetId: string, emoji: string, message?: string) => void;
  onDeleteCheer: (id: string) => void;
}

export function CheerBar({
  targetType,
  targetId,
  cheers,
  currentUserId,
  partnerName,
  onSendCheer,
  onDeleteCheer,
}: CheerBarProps) {
  const [open, setOpen] = useState(false);
  const [selectedEmoji, setSelectedEmoji] = useState('🎉');
  const [note, setNote] = useState('');

  const itemCheers = cheers.filter((c) => c.targetType === targetType && c.targetId === targetId);
  const myCheer = itemCheers.find((c) => c.senderId === currentUserId);

  const handleOpen = () => {
    setSelectedEmoji(myCheer?.emoji || '🎉');
    setNote(myCheer?.message || '');
    setOpen((v) => !v);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSendCheer(targetType, targetId, selectedEmoji, note.trim() || undefined);
    setOpen(false);
  };

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {itemCheers.map((c) => {
          const isMine = c.senderId === currentUserId;
          return (
            <span
              key={c.id}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                isMine
                  ? 'bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-200 ring-pink-200 dark:ring-pink-900'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 ring-amber-200 dark:ring-amber-900'
              }`}
              title={isMine ? 'Your cheer' : `Cheer from ${partnerName}`}
            >
              <span>{c.emoji}</span>
              {c.message ? <span className="max-w-[180px] truncate">{c.message}</span> : <span>{isMine ? 'You' : partnerName.split(' ')[0]}</span>}
              {isMine && (
                <button
                  type="button"
                  onClick={() => onDeleteCheer(c.id)}
                  aria-label="Remove your cheer"
                  className="ml-0.5 opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          );
        })}

        <button
          type="button"
          onClick={handleOpen}
          className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-pink-100 dark:hover:bg-pink-950/50 hover:text-pink-700 dark:hover:text-pink-300 transition cursor-pointer"
        >
          <SmilePlus className="h-3 w-3" />
          {myCheer ? 'Edit cheer' : 'Cheer'}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleSubmit}
            className="overflow-hidden rounded-2xl bg-slate-50 dark:bg-slate-800/80 p-3 ring-1 ring-slate-200/80 dark:ring-slate-700 space-y-2"
          >
            <div className="flex items-center gap-1.5">
              {CHEER_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setSelectedEmoji(em)}
                  className={`flex h-8 w-8 items-center justify-center rounded-xl text-base transition cursor-pointer ${
                    selectedEmoji === em
                      ? 'bg-pink-200 dark:bg-pink-900/70 ring-2 ring-pink-500 scale-105'
                      : 'bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={160}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add a short encouraging note (optional)…"
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-pink-400"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:from-pink-400 hover:to-rose-400 cursor-pointer"
              >
                <Send className="h-3 w-3" />
                Send
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
