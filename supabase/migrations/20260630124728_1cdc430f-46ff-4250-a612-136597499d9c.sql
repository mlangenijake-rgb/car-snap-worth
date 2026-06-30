CREATE INDEX IF NOT EXISTS car_scans_user_created_at_idx
  ON public.car_scans (user_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS user_achievements_user_code_idx
  ON public.user_achievements (user_id, code);

ANALYZE public.car_scans;
ANALYZE public.user_achievements;