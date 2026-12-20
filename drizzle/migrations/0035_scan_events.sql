CREATE TABLE public.scan_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  image_type text NOT NULL,
  blurry boolean NOT NULL DEFAULT false,
  glare_on_text boolean NOT NULL DEFAULT false,
  card_cut_off boolean NOT NULL DEFAULT false,
  too_dark boolean NOT NULL DEFAULT false,
  readable boolean NOT NULL DEFAULT false,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX scan_events_user_created_idx ON public.scan_events (user_id, created_at DESC);
GRANT SELECT ON public.scan_events TO authenticated;
GRANT ALL ON public.scan_events TO service_role;
ALTER TABLE public.scan_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see their own scan events" ON public.scan_events
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));