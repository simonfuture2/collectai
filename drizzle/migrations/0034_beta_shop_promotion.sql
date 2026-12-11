CREATE TABLE public.beta_shop_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL UNIQUE REFERENCES public.agent_leads(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  claimed_by uuid UNIQUE,
  claimed_at timestamptz,
  beta_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.beta_shop_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read beta shop codes" ON public.beta_shop_codes FOR SELECT TO authenticated
  USING ((select public.is_admin((select auth.uid()))));

-- Allow the claim function to set beta fields.
CREATE OR REPLACE FUNCTION public.guard_beta_fields()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
BEGIN
  IF NEW.beta_access_until IS DISTINCT FROM OLD.beta_access_until
     OR NEW.beta_eligible IS DISTINCT FROM OLD.beta_eligible
     OR NEW.beta_price_locked_at IS DISTINCT FROM OLD.beta_price_locked_at
     OR NEW.price_check_beta IS DISTINCT FROM OLD.price_check_beta THEN
    IF uid IS NULL OR jwt_role = 'service_role' OR current_setting('app.beta_shop_claim', true) = 'on' THEN
      RETURN NEW;
    END IF;
    IF NOT public.is_admin(uid) THEN
      RAISE EXCEPTION 'Only admins may modify beta program fields';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

-- Backend only: code for a lead (created on first use).
CREATE OR REPLACE FUNCTION public.beta_shop_code_for(p_lead_id uuid)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v text;
BEGIN
  SELECT code INTO v FROM public.beta_shop_codes WHERE lead_id = p_lead_id;
  IF v IS NOT NULL THEN RETURN v; END IF;
  LOOP
    v := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    BEGIN
      INSERT INTO public.beta_shop_codes (lead_id, code) VALUES (p_lead_id, v);
      RETURN v;
    EXCEPTION WHEN unique_violation THEN
      SELECT code INTO v FROM public.beta_shop_codes WHERE lead_id = p_lead_id;
      IF v IS NOT NULL THEN RETURN v; END IF;
    END;
  END LOOP;
END $$;
REVOKE EXECUTE ON FUNCTION public.beta_shop_code_for(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.beta_shop_code_for(uuid) TO service_role;

-- Public: is this code valid (no private data).
CREATE OR REPLACE FUNCTION public.beta_shop_code_status(p_code text)
 RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT CASE WHEN c.id IS NULL THEN 'invalid' WHEN c.claimed_by IS NULL THEN 'available' ELSE 'claimed' END
  FROM (SELECT 1) x LEFT JOIN public.beta_shop_codes c ON c.code = upper(trim(p_code));
$$;
GRANT EXECUTE ON FUNCTION public.beta_shop_code_status(text) TO anon, authenticated;

-- Signed-in user claims: 90 days Pro access + 100 credits.
CREATE OR REPLACE FUNCTION public.beta_shop_claim(p_code text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE uid uuid := auth.uid(); c public.beta_shop_codes; v_until timestamptz;
BEGIN
  IF uid IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'sign_in'); END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = uid AND email_confirmed_at IS NOT NULL) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'confirm_email'); END IF;
  SELECT * INTO c FROM public.beta_shop_codes WHERE code = upper(trim(p_code)) FOR UPDATE;
  IF c.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'invalid'); END IF;
  IF c.claimed_by = uid THEN RETURN jsonb_build_object('ok', true, 'already', true, 'beta_until', c.beta_until); END IF;
  IF c.claimed_by IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'claimed'); END IF;
  IF EXISTS (SELECT 1 FROM public.beta_shop_codes WHERE claimed_by = uid) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'account_used'); END IF;

  PERFORM public.add_credits(uid, 100);
  PERFORM set_config('app.beta_shop_claim', 'on', true);
  UPDATE public.user_credits SET beta_access_until = greatest(coalesce(beta_access_until, now()), now() + interval '90 days'), updated_at = now()
   WHERE user_id = uid RETURNING beta_access_until INTO v_until;
  PERFORM set_config('app.beta_shop_claim', 'off', true);
  INSERT INTO public.credit_transactions (user_id, amount, type, description) VALUES (uid, 100, 'bonus', 'Card shop beta promotion');
  UPDATE public.beta_shop_codes SET claimed_by = uid, claimed_at = now(), beta_until = v_until WHERE id = c.id;
  UPDATE public.agent_leads SET user_id = coalesce(user_id, uid), tags = array(SELECT DISTINCT unnest(tags || ARRAY['beta_claimed'])) WHERE id = c.lead_id;
  INSERT INTO public.agent_activities (lead_id, type, body) VALUES (c.lead_id, 'note', 'Claimed card shop beta (90 days Pro + 100 credits)');
  PERFORM public.agent_stop_enrollment(p_lead_id => c.lead_id, p_status => 'stopped_signup', p_reason => 'beta claimed');
  RETURN jsonb_build_object('ok', true, 'beta_until', v_until);
END $$;
REVOKE EXECUTE ON FUNCTION public.beta_shop_claim(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.beta_shop_claim(text) TO authenticated;

-- Sequence + fixed-text templates.
WITH t1 AS (INSERT INTO public.email_templates (name, lane, subject, body) VALUES ('Seq · Shop beta 1 · Offer', 'cold', 'Free Pro for {{business_name|your shop}}?',
'Hi {{first_name|there}},

I''m {{rep_name}}, founder of MyCollectAI. It''s an app that prices cards from a photo using PriceCharting market data, which helps at the counter with buy-ins.

We''re inviting a small group of card shops into our beta. Beta shops get 90 days of Pro free plus 100 scan credits. In return we''d love honest feedback on what works and what doesn''t.

Would {{business_name|your shop}} like a spot?

{{rep_signature}}') RETURNING id),
t2 AS (INSERT INTO public.email_templates (name, lane, subject, body) VALUES ('Seq · Shop beta 2 · Claim link', 'cold', 'Your beta spot',
'Hi {{first_name|there}},

Following up on the beta invite. I set aside a spot for {{business_name|your shop}}: 90 days of Pro free and 100 scan credits.

You can claim it here, it takes a minute: {{beta_claim_link}}

Any questions before you try it?

{{rep_signature}}') RETURNING id),
t3 AS (INSERT INTO public.email_templates (name, lane, subject, body) VALUES ('Seq · Shop beta 3 · Last note', 'cold', 'Last note on the beta',
'Hi {{first_name|there}},

Last note from me. The beta spot for {{business_name|your shop}} is still open if you want it: {{beta_claim_link}}

If now isn''t a good time, no problem. Should I check back in a few months?

{{rep_signature}}') RETURNING id),
s AS (INSERT INTO public.agent_sequences (slug, name, lane, lead_type, active, auto_approve) VALUES ('shop_beta', 'Card shop beta promotion', 'cold', 'card_shop', true, false) RETURNING id)
INSERT INTO public.agent_sequence_steps (sequence_id, step_no, day_offset, channel, template_id, angle, include_link, require_approval)
SELECT s.id, 1, 1, 'email', t1.id, 'Beta invite: 90 days Pro + 100 credits, ask if they want a spot (no links).', false, true FROM s, t1
UNION ALL SELECT s.id, 2, 4, 'email', t2.id, 'Personal beta claim link.', true, true FROM s, t2
UNION ALL SELECT s.id, 3, 8, 'email', t3.id, 'Last note with claim link.', true, true FROM s, t3;