CREATE TABLE public.collection_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  front_path text,
  back_path text,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','verifying','failed','added')),
  extracted jsonb NOT NULL DEFAULT '{}'::jsonb,
  pricecharting_id bigint,
  finish text,
  card_id uuid REFERENCES public.cards(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX collection_drafts_user_idx ON public.collection_drafts (user_id, created_at DESC);
CREATE INDEX collection_drafts_card_idx ON public.collection_drafts (card_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.collection_drafts TO authenticated;
GRANT ALL ON public.collection_drafts TO service_role;
ALTER TABLE public.collection_drafts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own drafts" ON public.collection_drafts FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users create own drafts" ON public.collection_drafts FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users update own drafts" ON public.collection_drafts FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own drafts" ON public.collection_drafts FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- Signed-in users may only attach photos in the draft's own folder; results are backend-written.
CREATE OR REPLACE FUNCTION public.collection_drafts_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  backend boolean := coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
                     OR coalesce(auth.role(), '') = 'service_role' OR auth.uid() IS NULL;
  folder text;
BEGIN
  NEW.updated_at := now();
  IF backend THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.user_id := auth.uid();
    NEW.status := 'in_progress';
    NEW.extracted := '{}'::jsonb;
    NEW.card_id := NULL;
  ELSE
    IF OLD.status = 'added' THEN RAISE EXCEPTION 'This card was already added'; END IF;
    NEW.id := OLD.id; NEW.user_id := OLD.user_id; NEW.card_id := OLD.card_id;
    NEW.pricecharting_id := OLD.pricecharting_id; NEW.finish := OLD.finish;
    NEW.created_at := OLD.created_at;
    IF NEW.front_path IS DISTINCT FROM OLD.front_path OR NEW.back_path IS DISTINCT FROM OLD.back_path THEN
      NEW.status := 'in_progress';
      NEW.extracted := '{}'::jsonb;
    ELSE
      NEW.status := OLD.status; NEW.extracted := OLD.extracted;
    END IF;
  END IF;
  folder := NEW.user_id::text || '/collect-' || NEW.id::text || '/';
  IF NEW.front_path IS NOT NULL AND NEW.front_path <> folder || 'front.jpg' THEN RAISE EXCEPTION 'Invalid front photo path'; END IF;
  IF NEW.back_path IS NOT NULL AND NEW.back_path <> folder || 'back.jpg' THEN RAISE EXCEPTION 'Invalid back photo path'; END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER collection_drafts_guard BEFORE INSERT OR UPDATE ON public.collection_drafts
FOR EACH ROW EXECUTE FUNCTION public.collection_drafts_guard();