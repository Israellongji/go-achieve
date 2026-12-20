import { SparkyMascot } from './AuthUI';

export function SplashScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF7FF] dark:bg-[#0F0D1F]">
      <div className="flex flex-col items-center gap-3">
        <div className="animate-float-slow flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 shadow-lg shadow-violet-500/30">
          <SparkyMascot className="h-11 w-11" />
        </div>
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Getting things ready…</p>
      </div>
    </div>
  );
}
