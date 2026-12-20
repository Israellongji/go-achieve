import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from './ThemeProvider';
import type { ThemeMode } from './ThemeProvider';

const OPTIONS: { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'dark', label: 'Dark', icon: Moon },
  { mode: 'system', label: 'System', icon: Monitor },
];

/** Segmented Light / Dark / System control. */
export function ThemeSwitcher({
  compact = false,
  onModeChange,
}: {
  compact?: boolean;
  onModeChange?: (mode: ThemeMode) => void;
}) {
  const { mode, setMode } = useTheme();
  return (
    <div
      role="radiogroup"
      aria-label="Appearance"
      className="inline-flex w-full rounded-xl bg-slate-100 dark:bg-slate-800 p-1 gap-1"
    >
      {OPTIONS.map(({ mode: m, label, icon: Icon }) => {
        const active = mode === m;
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              setMode(m);
              onModeChange?.(m);
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold transition cursor-pointer ${
              active
                ? 'bg-white dark:bg-slate-950 text-indigo-600 dark:text-indigo-300 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {!compact && label}
          </button>
        );
      })}
    </div>
  );
}
