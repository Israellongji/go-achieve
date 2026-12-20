# Supabase setup for Spark & Grow

## 1. Create the project
1. Go to https://supabase.com/dashboard → **New project** (name: `spark-and-grow`, pick the region closest to your users, save the DB password).
2. Wait for it to finish provisioning.

## 2. Apply the database schema
Open **SQL Editor → New query**, paste the contents of each file in `supabase/migrations/` **in filename order**, and run it.
(Or with the Supabase CLI: `supabase link --project-ref <ref>` then `supabase db push`.)

## 3. Auth settings (Authentication → URL Configuration)
- **Site URL**: your Vercel production URL, e.g. `https://your-app.vercel.app`
- **Redirect URLs** (add all):
  - `https://your-app.vercel.app/**`
  - `https://*-your-team.vercel.app/**` (preview deployments)
  - `http://localhost:5173/**`
- Authentication → Providers → Email: keep **Confirm email** ON (recommended).
- Authentication → Policies / Passwords: minimum length **8**.

## 4. Environment variables
From **Project Settings → API** copy the Project URL and the `anon` public key.

- Local: copy `.env.example` → `.env.local` and fill in.
- Vercel: Project → Settings → Environment Variables → add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (Production + Preview), then redeploy.

## 5. (Optional) Google sign-in
1. Google Cloud Console → APIs & Services → Credentials → **Create OAuth client ID** (Web application).
   - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
2. Supabase → Authentication → Providers → **Google** → paste Client ID + Secret → Enable.
3. Set `VITE_ENABLE_GOOGLE_AUTH=true` locally and in Vercel, redeploy.
