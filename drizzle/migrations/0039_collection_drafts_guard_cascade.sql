CREATE OR REPLACE FUNCTION public.collection_drafts_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  backend boolean := coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
                     OR coalesce(auth.role(), '') = 'service_role' OR auth.uid() IS NULL;
  folder text;
BEGIN
  NEW.updated_at := now();
  IF backend THEN RETURN NEW; END IF;
  -- The database unlinking a deleted card (foreign key) is not a user edit.
  IF TG_OP = 'UPDATE' AND pg_trigger_depth() > 1 THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.user_id := auth.uid();
    NEW.card_id := NULL;
  ELSE
    IF OLD.status = 'added' THEN RAISE EXCEPTION 'This card was already added'; END IF;
    NEW.id := OLD.id; NEW.user_id := OLD.user_id; NEW.card_id := OLD.card_id;
    NEW.pricecharting_id := OLD.pricecharting_id; NEW.finish := OLD.finish;
    NEW.created_at := OLD.created_at;
  END IF;
  -- A user write is always a photo save: earlier check results no longer apply.
  NEW.status := 'in_progress';
  NEW.extracted := '{}'::jsonb;
  folder := NEW.user_id::text || '/collect-' || NEW.id::text || '/';
  IF NEW.front_path IS NOT NULL AND NEW.front_path <> folder || 'front.jpg' THEN RAISE EXCEPTION 'Invalid front photo path'; END IF;
  IF NEW.back_path IS NOT NULL AND NEW.back_path <> folder || 'back.jpg' THEN RAISE EXCEPTION 'Invalid back photo path'; END IF;
  RETURN NEW;
END $$;