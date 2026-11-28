import { AnimatePresence, motion } from 'framer-motion';
import { Award, PartyPopper, Sparkles, X } from 'lucide-react';
import { useEffect } from 'react';
import type { CelebrationEvent } from '../types';

interface CelebrationToastProps {
  celebration: CelebrationEvent | null;
  onDismiss: () => void;
}

export function CelebrationToast({ celebration, onDismiss }: CelebrationToastProps) {
  useEffect(() => {
    if (!celebration) return;
    const timer = setTimeout(onDismiss, 4200);
    return () => clearTimeout(timer);
  }, [celebration, onDismiss]);

  return (
    <AnimatePresence>
      {celebration && (
        <motion.div
          key={celebration.id}
          initial={{ opacity: 0, y: 60, scale: 0.85 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 40, scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 360, damping: 22 }}
          className="fixed bottom-20 sm:bottom-6 left-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2"
        >
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-amber-400 via-pink-500 to-violet-600 p-[2px] shadow-2xl shadow-pink-500/30">
            <div className="flex items-center gap-3.5 rounded-[14px] bg-white dark:bg-slate-900 px-4 py-3.5">
              <motion.div
                animate={{ rotate: [0, -14, 14, -8, 8, 0], scale: [1, 1.18, 1] }}
                transition={{ duration: 0.7 }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-pink-500 text-white shadow-md"
              >
                {celebration.kind === 'goal' || celebration.kind === 'levelup' ? (
                  <Award className="h-6 w-6" />
                ) : (
                  <PartyPopper className="h-6 w-6" />
                )}
              </motion.div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {celebration.title}
                  </p>
                  <span className="shrink-0 inline-flex items-center gap-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 px-2 py-0.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                    <Sparkles className="h-3 w-3" />+{celebration.xp} XP
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {celebration.subtitle}
                </p>
              </div>

              <button
                onClick={onDismiss}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 cursor-pointer"
                aria-label="Close celebration"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
