-- ============================================================
-- MOBILE STATE SNAPSHOTS
-- One JSON snapshot per account. The phone writes the same
-- snapshot it keeps in local storage, so signing in on a new
-- device restores pantry, diet, taste rules and saved recipes.
--
-- This migration is self-contained: it only depends on
-- Supabase Auth, not on the web/API tables.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.mobile_states (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  state JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
ALTER TABLE public.mobile_states ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own mobile state" ON public.mobile_states;
CREATE POLICY "Users can view own mobile state"
  ON public.mobile_states FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own mobile state" ON public.mobile_states;
CREATE POLICY "Users can insert own mobile state"
  ON public.mobile_states FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own mobile state" ON public.mobile_states;
CREATE POLICY "Users can update own mobile state"
  ON public.mobile_states FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own mobile state" ON public.mobile_states;
CREATE POLICY "Users can delete own mobile state"
  ON public.mobile_states FOR DELETE
  USING (auth.uid() = user_id);

-- The SQL editor does not add table privileges automatically. Signed-in users
-- still only see their own row because of the policies above.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mobile_states TO authenticated;
