-- HabitFit AI: akun dan data pengguna di Supabase.
-- Jalankan SETELAH 001 dan 002 (Supabase SQL Editor atau `supabase db push`). Aman dijalankan ulang.
--
-- Aplikasi memakai akun sendiri (email + hash scrypt), bukan Supabase Auth. Backend menjadi
-- satu-satunya pintu masuk dengan service-role key, sehingga semua tabel di bawah dikunci
-- untuk peran anon dan authenticated (RLS aktif tanpa policy, hak akses dicabut).

-- 1. Akun dan sesi ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.app_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS app_users_email_key ON public.app_users (lower(email));

CREATE TABLE IF NOT EXISTS public.app_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_app_sessions_user ON public.app_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_app_sessions_expires ON public.app_sessions (expires_at);

-- 2. profiles menunjuk ke app_users, bukan auth.users ----------------------------------

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_id_app_users_fkey;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_id_app_users_fkey
  FOREIGN KEY (id) REFERENCES public.app_users(id) ON DELETE CASCADE NOT VALID;

-- 3. Kolom tambahan pada tabel dari 001 ----------------------------------------------------
-- client_id = id yang dibuat aplikasi di perangkat, dipakai untuk upsert.
-- position = urutan item seperti yang ditampilkan di aplikasi.

ALTER TABLE public.daily_agendas
  ADD COLUMN IF NOT EXISTS client_id TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  ADD COLUMN IF NOT EXISTS position INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'plan';
ALTER TABLE public.daily_agendas DROP CONSTRAINT IF EXISTS daily_agendas_source_check;
ALTER TABLE public.daily_agendas
  ADD CONSTRAINT daily_agendas_source_check CHECK (source IN ('plan', 'manual'));
CREATE UNIQUE INDEX IF NOT EXISTS daily_agendas_client_key
  ON public.daily_agendas (user_id, agenda_date, client_id);

ALTER TABLE public.nutrition_logs
  ADD COLUMN IF NOT EXISTS client_id TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  ADD COLUMN IF NOT EXISTS position INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS meal_type TEXT,
  ADD COLUMN IF NOT EXISTS origin TEXT,
  ADD COLUMN IF NOT EXISTS note TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS nutrition_logs_client_key
  ON public.nutrition_logs (user_id, logged_date, client_id);

ALTER TABLE public.weight_logs
  ADD COLUMN IF NOT EXISTS client_id TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  ADD COLUMN IF NOT EXISTS position INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS date_label TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS weight_logs_client_key
  ON public.weight_logs (user_id, client_id);

ALTER TABLE public.weekly_routines
  ADD COLUMN IF NOT EXISTS client_id TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  ADD COLUMN IF NOT EXISTS position INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS weekly_routines_client_key
  ON public.weekly_routines (user_id, client_id);

-- 4. Tabel baru -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  onboarded BOOLEAN NOT NULL DEFAULT FALSE,
  intro_seen BOOLEAN NOT NULL DEFAULT FALSE,
  tours_seen JSONB NOT NULL DEFAULT '{}'::jsonb,
  celebrated_target NUMERIC(5,2),
  notifications_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  target_calories INTEGER,
  target_protein_g INTEGER,
  medical_veto_triggered BOOLEAN NOT NULL DEFAULT FALSE,
  medical_adjustment_detail TEXT NOT NULL DEFAULT '',
  coordinator_banner TEXT NOT NULL DEFAULT '',
  agenda_date DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.daily_intake (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  intake_date DATE NOT NULL,
  calories_kcal INTEGER NOT NULL DEFAULT 0,
  protein_g NUMERIC(7,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, intake_date)
);

CREATE TABLE IF NOT EXISTS public.activity_days (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_date DATE NOT NULL,
  PRIMARY KEY (user_id, activity_date)
);

CREATE TABLE IF NOT EXISTS public.ai_plans (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  source TEXT NOT NULL DEFAULT 'local',
  plan JSONB NOT NULL DEFAULT '{}'::jsonb,
  generated_at TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.daily_meals (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  meals_date DATE NOT NULL,
  meals JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.workout_plans (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workout_key TEXT NOT NULL,
  plan JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, workout_key)
);

CREATE TABLE IF NOT EXISTS public.weekly_reviews (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  review_date DATE NOT NULL,
  review JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, review_date)
);

-- 5. Kunci akses: hanya backend (service_role) yang boleh menyentuh data pengguna --------

ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_intake ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_reviews ENABLE ROW LEVEL SECURITY;

-- Kunci anon (publik) tidak boleh membaca atau menulis data pengguna lewat API Supabase.
REVOKE ALL ON
  public.app_users, public.app_sessions, public.profiles, public.user_settings,
  public.daily_agendas, public.weekly_routines, public.nutrition_logs, public.weight_logs,
  public.daily_intake, public.activity_days, public.ai_plans, public.daily_meals,
  public.workout_plans, public.weekly_reviews, public.agent_deliberations
FROM anon, authenticated;

-- 6. Minta API Supabase (PostgREST) memuat ulang daftar tabel agar tabel baru langsung terbaca.
NOTIFY pgrst, 'reload schema';
