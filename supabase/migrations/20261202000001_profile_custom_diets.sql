-- ============================================================
-- CUSTOM DIET GUIDANCE
-- Free-text diets researched on the web (or resolved offline)
-- are stored as structured JSON alongside the built-in diet
-- types, so the API can apply the same rules to every recipe.
-- ============================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS custom_diets JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Keep the payload an array; the API validates the shape with Zod.
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_custom_diets_is_array;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_custom_diets_is_array
  CHECK (jsonb_typeof(custom_diets) = 'array');
