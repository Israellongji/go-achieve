import { motion } from 'framer-motion';
import { Heart, Sparkles, Target, Trophy } from 'lucide-react';
import { Link } from 'react-router';
import { isSupabaseConfigured } from '../../lib/supabase';
import { AuthLayout, FormAlert } from './AuthUI';

const FEATURES = [
  { icon: Target, text: 'Plan your days, weeks & big goals' },
  { icon: Trophy, text: 'Celebrate every small and big win' },
  { icon: Heart, text: 'Grow together with your spouse' },
];

export function WelcomePage() {
  return (
    <AuthLayout title="Spark & Grow" subtitle="Your joyful planner — for you, and for the two of you.">
      <ul className="space-y-3">
        {FEATURES.map(({ icon: Icon, text }, i) => (
          <motion.li
            key={text}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 + i * 0.08 }}
            className="flex items-center gap-3 text-sm font-semibold text-slate-700 dark:text-slate-200"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-300">
              <Icon className="h-4 w-4" />
            </span>
            {text}
          </motion.li>
        ))}
      </ul>

      {!isSupabaseConfigured && (
        <div className="mt-5">
          <FormAlert kind="info">
            Backend not connected yet. Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to
            your environment to enable accounts.
          </FormAlert>
        </div>
      )}

      <div className="mt-6 space-y-2.5">
        <Link
          to="/signup"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 transition"
        >
          <Sparkles className="h-4 w-4" />
          Create my account
        </Link>
        <Link
          to="/login"
          className="flex w-full items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm font-bold text-slate-700 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
        >
          I already have an account
        </Link>
      </div>
    </AuthLayout>
  );
}
