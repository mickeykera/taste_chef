-- ============================================================
-- MOBILE STATE SNAPSHOTS
-- One JSON snapshot per account. The phone writes the same
-- snapshot it keeps in local storage, so signing in on a new
-- device restores pantry, diet, taste rules and saved recipes.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.mobile_states (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  state JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE TRIGGER set_mobile_states_updated_at
  BEFORE UPDATE ON public.mobile_states
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
ALTER TABLE public.mobile_states ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own mobile state"
  ON public.mobile_states FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own mobile state"
  ON public.mobile_states FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own mobile state"
  ON public.mobile_states FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own mobile state"
  ON public.mobile_states FOR DELETE
  USING (auth.uid() = user_id);
