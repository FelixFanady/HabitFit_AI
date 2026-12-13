-- HabitFit AI Security Hardening
-- Jalankan SETELAH 001_initial_schema.sql (Supabase SQL Editor atau `supabase db push`).
-- Aman dijalankan ulang (idempoten).

-- 1. Pengguna tidak boleh mengubah role-nya sendiri (mencegah eskalasi ke 'admin').
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id AND role = 'user');

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.protect_profile_role()
RETURNS TRIGGER AS $$
BEGIN
  -- Koneksi langsung (SQL Editor) dan service_role boleh mengubah role.
  IF NEW.role IS DISTINCT FROM OLD.role AND auth.role() IN ('authenticated', 'anon') THEN
    RAISE EXCEPTION 'Kolom role tidak boleh diubah oleh pengguna.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS protect_profile_role_trigger ON public.profiles;
CREATE TRIGGER protect_profile_role_trigger
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_role();

-- 2. Policy "FOR ALL" dilengkapi WITH CHECK agar INSERT/UPDATE tidak bisa menulis baris milik orang lain.
DROP POLICY IF EXISTS "Users manage own deliberations" ON public.agent_deliberations;
CREATE POLICY "Users manage own deliberations" ON public.agent_deliberations
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own daily agendas" ON public.daily_agendas;
CREATE POLICY "Users manage own daily agendas" ON public.daily_agendas
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own weekly routines" ON public.weekly_routines;
CREATE POLICY "Users manage own weekly routines" ON public.weekly_routines
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own nutrition logs" ON public.nutrition_logs;
CREATE POLICY "Users manage own nutrition logs" ON public.nutrition_logs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own weight logs" ON public.weight_logs;
CREATE POLICY "Users manage own weight logs" ON public.weight_logs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 3. Bucket foto makanan menjadi privat, dengan batas ukuran dan tipe file.
--    Foto diakses lewat signed URL dari backend, atau lewat policy folder pemilik di bawah.
UPDATE storage.buckets
SET public = FALSE,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
WHERE id = 'food-photos';

DROP POLICY IF EXISTS "Authenticated users upload food photos" ON storage.objects;
DROP POLICY IF EXISTS "Public view food photos" ON storage.objects;
DROP POLICY IF EXISTS "Users upload own food photos" ON storage.objects;
DROP POLICY IF EXISTS "Users view own food photos" ON storage.objects;
DROP POLICY IF EXISTS "Users delete own food photos" ON storage.objects;

CREATE POLICY "Users upload own food photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'food-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users view own food photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'food-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users delete own food photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'food-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

-- 4. Indeks pendukung query sinkronisasi PWA per pengguna dan tanggal.
CREATE INDEX IF NOT EXISTS idx_daily_agendas_user_date ON public.daily_agendas (user_id, agenda_date);
CREATE INDEX IF NOT EXISTS idx_nutrition_logs_user_date ON public.nutrition_logs (user_id, logged_date);
CREATE INDEX IF NOT EXISTS idx_weight_logs_user_date ON public.weight_logs (user_id, recorded_date);
CREATE INDEX IF NOT EXISTS idx_agent_deliberations_user ON public.agent_deliberations (user_id, created_at DESC);
