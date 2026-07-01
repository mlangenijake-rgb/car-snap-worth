DROP POLICY IF EXISTS "own ach insert" ON public.user_achievements;
REVOKE INSERT ON public.user_achievements FROM authenticated;