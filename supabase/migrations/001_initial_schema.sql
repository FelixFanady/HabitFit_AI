-- HabitFit AI Initial Supabase Schema
-- Run in Supabase SQL Editor or via `supabase db push`.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. User Profiles & Medical/Lifestyle Context
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT 'Pengguna HabitFit',
  email TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  sex TEXT DEFAULT 'male' CHECK (sex IN ('male', 'female')),
  age INTEGER CHECK (age IS NULL OR (age >= 13 AND age <= 120)),
  height_cm NUMERIC(5,2) CHECK (height_cm IS NULL OR (height_cm >= 80 AND height_cm <= 250)),
  weight_kg NUMERIC(5,2) CHECK (weight_kg IS NULL OR (weight_kg >= 20 AND weight_kg <= 400)),
  target_weight_kg NUMERIC(5,2) CHECK (target_weight_kg IS NULL OR (target_weight_kg >= 20 AND target_weight_kg <= 400)),
  goal TEXT DEFAULT 'turunkan_berat_badan',
  activity_level TEXT DEFAULT 'sedang' CHECK (activity_level IN ('rendah', 'sedang', 'tinggi')),
  diet_preference TEXT DEFAULT 'bebas' CHECK (diet_preference IN ('bebas', 'vegetarian')),
  wake_time TEXT DEFAULT '05:30',
  busiest_time TEXT DEFAULT 'siang' CHECK (busiest_time IN ('pagi', 'siang', 'sore', 'malam')),
  food_allergies TEXT[] NOT NULL DEFAULT '{}',
  medical_history TEXT[] NOT NULL DEFAULT '{}',
  health_data_consent BOOLEAN NOT NULL DEFAULT TRUE,
  streak_days INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Multi-Agent Deliberations (Explainable AI Logs)
CREATE TABLE IF NOT EXISTS public.agent_deliberations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  summary TEXT NOT NULL,
  daily_calorie_target_kcal INTEGER,
  daily_protein_target_g INTEGER,
  medical_veto_triggered BOOLEAN NOT NULL DEFAULT FALSE,
  medical_adjustment_note TEXT,
  agent_reasoning JSONB NOT NULL DEFAULT '{}'::jsonb,
  today_plan JSONB NOT NULL DEFAULT '{}'::jsonb,
  safety_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  execution_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Daily Agenda & Habit Checklist
CREATE TABLE IF NOT EXISTS public.daily_agendas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  agenda_date DATE NOT NULL DEFAULT CURRENT_DATE,
  time_label TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  agent_source TEXT NOT NULL CHECK (
    agent_source IN ('coordinator', 'nutrition', 'medical', 'fitness', 'behavioral', 'progress')
  ),
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Weekly Fitness Routines
CREATE TABLE IF NOT EXISTS public.weekly_routines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  day_of_week TEXT NOT NULL,
  time_label TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  icon_name TEXT NOT NULL DEFAULT 'fitness_center',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Nutrition Logs (Manual + Food Vision AI)
CREATE TABLE IF NOT EXISTS public.nutrition_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  logged_date DATE NOT NULL DEFAULT CURRENT_DATE,
  food_name TEXT NOT NULL,
  calories_kcal INTEGER NOT NULL DEFAULT 0,
  protein_g NUMERIC(6,2) NOT NULL DEFAULT 0,
  carbs_g NUMERIC(6,2) NOT NULL DEFAULT 0,
  fat_g NUMERIC(6,2) NOT NULL DEFAULT 0,
  photo_url TEXT,
  medical_safety_status TEXT NOT NULL DEFAULT 'safe' CHECK (medical_safety_status IN ('safe', 'caution', 'veto')),
  ai_analysis JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Curated Meals Catalog (Filtered by Medical AI)
CREATE TABLE IF NOT EXISTS public.recommended_meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  calories_kcal INTEGER NOT NULL,
  protein_g NUMERIC(6,2) NOT NULL,
  is_vegetarian BOOLEAN NOT NULL DEFAULT FALSE,
  is_spicy BOOLEAN NOT NULL DEFAULT FALSE,
  allergens TEXT[] NOT NULL DEFAULT '{}',
  contraindications TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Weight & Progress Logs
CREATE TABLE IF NOT EXISTS public.weight_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recorded_date DATE NOT NULL DEFAULT CURRENT_DATE,
  weight_kg NUMERIC(5,2) NOT NULL,
  delta_kg NUMERIC(5,2) DEFAULT 0,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. AI Provider Telemetry (Gemini Primary + OpenRouter Failover Logs)
CREATE TABLE IF NOT EXISTS public.ai_provider_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_name TEXT NOT NULL,
  provider TEXT NOT NULL,
  model_used TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ok',
  latency_ms INTEGER NOT NULL DEFAULT 0,
  fallback_triggered BOOLEAN NOT NULL DEFAULT FALSE,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_deliberations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_agendas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrition_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommended_meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weight_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_provider_logs ENABLE ROW LEVEL SECURITY;

-- Policies: users own their personal data
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "Users manage own deliberations" ON public.agent_deliberations
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users manage own daily agendas" ON public.daily_agendas
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users manage own weekly routines" ON public.weekly_routines
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users manage own nutrition logs" ON public.nutrition_logs
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users manage own weight logs" ON public.weight_logs
  FOR ALL USING (auth.uid() = user_id);

-- Curated meals readable by everyone
CREATE POLICY "Public read recommended meals" ON public.recommended_meals
  FOR SELECT USING (TRUE);

-- Admin telemetry readable by admins
CREATE POLICY "Admins read ai logs" ON public.ai_provider_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

-- Auto-create profile when a user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Storage bucket for Food Vision AI photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('food-photos', 'food-photos', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated users upload food photos"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'food-photos' AND auth.role() = 'authenticated');

CREATE POLICY "Public view food photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'food-photos');
