ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS is_graded boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS grade text,
  ADD COLUMN IF NOT EXISTS grade_special text,
  ADD COLUMN IF NOT EXISTS cert_number text,
  ADD COLUMN IF NOT EXISTS cert_verified boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.cards.is_graded IS 'True only for a card sealed in a grading case (slab). The GRADED badge reads this and nothing else.';
COMMENT ON COLUMN public.cards.grade IS 'Grade printed on the slab label, e.g. 8 or 9.5. Mirrors grade_numeric.';
COMMENT ON COLUMN public.cards.cert_number IS 'Cert number on the slab label. Mirrors grading_cert_number.';
COMMENT ON COLUMN public.cards.cert_verified IS 'True when the grading company''s own record confirmed the cert. Backend-written only.';

UPDATE public.cards SET
  cert_number = grading_cert_number,
  grade = CASE WHEN grade_numeric IS NOT NULL THEN trim_scale(grade_numeric)::text END,
  is_graded = (grading_company IS NOT NULL AND grade_numeric IS NOT NULL)
WHERE grading_company IS NOT NULL OR grading_cert_number IS NOT NULL OR grade_numeric IS NOT NULL;

CREATE OR REPLACE FUNCTION public.cards_sync_graded()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  from_app boolean := coalesce(auth.role(), '') IN ('authenticated', 'anon');
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.cert_number := coalesce(NEW.cert_number, NEW.grading_cert_number);
    NEW.grading_cert_number := coalesce(NEW.grading_cert_number, NEW.cert_number);
    IF NEW.grade IS NULL AND NEW.grade_numeric IS NOT NULL THEN NEW.grade := trim_scale(NEW.grade_numeric)::text; END IF;
    IF NEW.grade_numeric IS NULL AND NEW.grade ~ '^\d{1,2}(\.\d)?$' THEN NEW.grade_numeric := NEW.grade::numeric; END IF;
    IF from_app THEN NEW.cert_verified := false; END IF;
    IF NEW.grading_company IS NOT NULL AND NEW.grade IS NOT NULL THEN NEW.is_graded := true; END IF;
  ELSE
    IF NEW.cert_number IS DISTINCT FROM OLD.cert_number THEN NEW.grading_cert_number := NEW.cert_number;
    ELSIF NEW.grading_cert_number IS DISTINCT FROM OLD.grading_cert_number THEN NEW.cert_number := NEW.grading_cert_number; END IF;
    IF NEW.grade IS DISTINCT FROM OLD.grade THEN
      NEW.grade_numeric := CASE WHEN NEW.grade ~ '^\d{1,2}(\.\d)?$' THEN NEW.grade::numeric END;
    ELSIF NEW.grade_numeric IS DISTINCT FROM OLD.grade_numeric THEN
      NEW.grade := CASE WHEN NEW.grade_numeric IS NOT NULL THEN trim_scale(NEW.grade_numeric)::text END;
    END IF;
    IF from_app THEN NEW.cert_verified := OLD.cert_verified; END IF;
    -- A changed cert number is no longer the one that was confirmed.
    IF NEW.cert_number IS DISTINCT FROM OLD.cert_number AND NEW.cert_verified IS NOT DISTINCT FROM OLD.cert_verified THEN NEW.cert_verified := false; END IF;
    IF NEW.grading_company IS NOT NULL AND NEW.grade IS NOT NULL THEN
      NEW.is_graded := true;
    ELSIF NEW.is_graded IS NOT DISTINCT FROM OLD.is_graded
      AND (NEW.grading_company IS DISTINCT FROM OLD.grading_company OR NEW.grade IS DISTINCT FROM OLD.grade)
      AND OLD.grading_company IS NOT NULL AND OLD.grade IS NOT NULL THEN
      NEW.is_graded := false;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS cards_sync_graded ON public.cards;
CREATE TRIGGER cards_sync_graded BEFORE INSERT OR UPDATE ON public.cards
FOR EACH ROW EXECUTE FUNCTION public.cards_sync_graded();