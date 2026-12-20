ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS tutorial_price_check_hidden boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS tutorial_collect_hidden boolean NOT NULL DEFAULT false;