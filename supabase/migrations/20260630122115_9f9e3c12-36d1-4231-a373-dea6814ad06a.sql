
-- Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile read" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Car scans
CREATE TABLE public.car_scans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  make TEXT,
  model TEXT,
  year TEXT,
  rarity TEXT,
  rarity_score INTEGER,
  estimated_worth_usd BIGINT,
  worth_low_usd BIGINT,
  worth_high_usd BIGINT,
  summary TEXT,
  upgrade_recommendations JSONB,
  raw JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.car_scans TO authenticated;
GRANT ALL ON public.car_scans TO service_role;
ALTER TABLE public.car_scans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own scans read" ON public.car_scans FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own scans insert" ON public.car_scans FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own scans delete" ON public.car_scans FOR DELETE USING (auth.uid() = user_id);
CREATE INDEX car_scans_user_created ON public.car_scans(user_id, created_at DESC);

-- Achievements unlocked
CREATE TABLE public.user_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, code)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_achievements TO authenticated;
GRANT ALL ON public.user_achievements TO service_role;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own ach read" ON public.user_achievements FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own ach insert" ON public.user_achievements FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Storage policy: authenticated users manage their own folder in car-photos bucket
CREATE POLICY "car photos read" ON storage.objects FOR SELECT
  USING (bucket_id = 'car-photos');
CREATE POLICY "car photos upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'car-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "car photos delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'car-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
