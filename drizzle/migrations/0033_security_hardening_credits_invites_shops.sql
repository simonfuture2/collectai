-- 1. Backend-only functions
REVOKE EXECUTE ON FUNCTION public.add_credits(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_credits(uuid, integer) TO service_role;
REVOKE EXECUTE ON FUNCTION public.consume_daily_budget(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_daily_budget(text, integer) TO service_role;
REVOKE EXECUTE ON FUNCTION public.consume_ip_rate_limit(text, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ip_rate_limit(text, text, integer, integer) TO service_role;
REVOKE EXECUTE ON FUNCTION public.agent_claim_approved_emails() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agent_claim_approved_emails() TO service_role;

-- 2. Admin lookups answer only for yourself
CREATE OR REPLACE FUNCTION public.admin_role_of(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'admin')
$$;
REVOKE EXECUTE ON FUNCTION public.admin_role_of(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_role_of(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN coalesce(auth.role(), '') = 'service_role' OR _user_id = auth.uid() OR public.admin_role_of(auth.uid())
      THEN public.admin_role_of(_user_id)
    ELSE false END
$$;

CREATE OR REPLACE FUNCTION public.can_use_price_check(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN NOT (coalesce(auth.role(), '') = 'service_role' OR _uid = auth.uid() OR public.admin_role_of(auth.uid())) THEN false ELSE
    coalesce((SELECT (value)::text = 'true' FROM public.app_settings WHERE key = 'price_check_enabled'), false)
      OR public.admin_role_of(_uid)
      OR coalesce((SELECT price_check_beta FROM public.user_credits WHERE user_id = _uid), false) END;
$$;

CREATE OR REPLACE FUNCTION public.agent_leads_auto_assign()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v uuid;
BEGIN
  IF NEW.owner_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.sales_reps WHERE user_id = NEW.owner_id) THEN RETURN NEW; END IF;
  IF NEW.owner_id IS NOT NULL AND NOT (EXISTS (SELECT 1 FROM public.agent_admins WHERE user_id = NEW.owner_id) OR public.admin_role_of(NEW.owner_id)) THEN RETURN NEW; END IF;
  v := public.pick_rep_for(NEW.state, NEW.county);
  IF v IS NOT NULL THEN NEW.owner_id := v; END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN RETURN NEW;
END $$;

-- 3. Invitations need a confirmed email
CREATE OR REPLACE FUNCTION public.accept_rep_invite()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_email text; i record;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  SELECT lower(email) INTO v_email FROM auth.users WHERE id = auth.uid() AND email_confirmed_at IS NOT NULL;
  IF v_email IS NULL THEN RETURN public.is_sales_rep(); END IF;
  SELECT * INTO i FROM public.sales_rep_invites WHERE email = v_email AND accepted_at IS NULL;
  IF i.email IS NULL THEN RETURN public.is_sales_rep(); END IF;
  INSERT INTO public.sales_reps (user_id, display_name, email, territories, daily_touch_goal, commission_rate, ref_code)
  VALUES (auth.uid(), i.display_name, v_email, i.territories, i.daily_touch_goal, i.commission_rate, i.ref_code)
  ON CONFLICT (user_id) DO UPDATE SET active = true;
  UPDATE public.sales_rep_invites SET accepted_user_id = auth.uid(), accepted_at = now() WHERE email = v_email;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.partner_claim_invites()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_email text; i record; n int := 0;
BEGIN
  IF auth.uid() IS NULL THEN RETURN 0; END IF;
  SELECT lower(email) INTO v_email FROM auth.users WHERE id = auth.uid() AND email_confirmed_at IS NOT NULL;
  IF v_email IS NULL THEN RETURN 0; END IF;
  FOR i IN SELECT * FROM public.partner_staff_invites WHERE email = v_email AND accepted_at IS NULL LOOP
    INSERT INTO public.partner_shop_staff (shop_id, user_id, role) VALUES (i.shop_id, auth.uid(), i.role) ON CONFLICT DO NOTHING;
    IF i.role = 'owner' THEN UPDATE public.partner_shops SET owner_user_id = auth.uid() WHERE id = i.shop_id AND owner_user_id IS NULL; END IF;
    UPDATE public.partner_staff_invites SET accepted_at = now() WHERE id = i.id;
    n := n + 1;
  END LOOP;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.partner_invite_staff(_shop uuid, _email text, _role text DEFAULT 'staff'::text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_email text := lower(trim(_email)); v_user uuid;
BEGIN
  IF NOT public.can_manage_shop(_shop) THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF _role NOT IN ('owner','staff') THEN RAISE EXCEPTION 'bad role'; END IF;
  IF _role = 'owner' AND NOT public.can_run_shop(_shop) THEN RAISE EXCEPTION 'only the team can add owners'; END IF;
  IF v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' THEN RAISE EXCEPTION 'invalid email'; END IF;
  SELECT id INTO v_user FROM auth.users WHERE lower(email) = v_email AND email_confirmed_at IS NOT NULL LIMIT 1;
  IF v_user IS NOT NULL AND v_user = auth.uid() AND NOT public.is_lead_admin() THEN RAISE EXCEPTION 'you cannot add yourself'; END IF;
  IF v_user IS NOT NULL THEN
    INSERT INTO public.partner_shop_staff (shop_id, user_id, role) VALUES (_shop, v_user, _role)
      ON CONFLICT (shop_id, user_id) DO UPDATE SET role = EXCLUDED.role;
    IF _role = 'owner' THEN UPDATE public.partner_shops SET owner_user_id = v_user WHERE id = _shop AND owner_user_id IS NULL; END IF;
    RETURN jsonb_build_object('added', true);
  END IF;
  INSERT INTO public.partner_staff_invites (shop_id, email, role, invited_by) VALUES (_shop, v_email, _role, auth.uid())
    ON CONFLICT (shop_id, email) DO UPDATE SET role = EXCLUDED.role, accepted_at = NULL;
  RETURN jsonb_build_object('added', false, 'invited', true);
END $$;

-- 4. Shop access and activation
CREATE OR REPLACE FUNCTION public.can_run_shop(_shop uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_lead_admin() OR (public.is_sales_rep() AND EXISTS (SELECT 1 FROM public.partner_shops WHERE id = _shop AND rep_id = auth.uid()))
$$;

CREATE OR REPLACE FUNCTION public.is_shop_owner(_shop uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.partner_shop_staff WHERE shop_id = _shop AND user_id = auth.uid() AND role = 'owner')
$$;

CREATE OR REPLACE FUNCTION public.partner_approve_page(_shop uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.partner_shops;
BEGIN
  SELECT * INTO p FROM public.partner_shops WHERE id = _shop;
  IF NOT (public.is_lead_admin() OR (public.is_shop_owner(_shop) AND p.rep_id IS DISTINCT FROM auth.uid())) THEN RAISE EXCEPTION 'only the shop owner can approve the page'; END IF;
  UPDATE public.partner_shops SET owner_approved_at = coalesce(owner_approved_at, now()),
    status = CASE WHEN status = 'onboarding' THEN 'active' ELSE status END,
    checklist = checklist || '{"page_approved": true}'::jsonb WHERE id = _shop;
  IF p.lead_id IS NOT NULL THEN
    UPDATE public.agent_leads SET stage = 'active_partner' WHERE id = p.lead_id AND stage <> 'active_partner';
    INSERT INTO public.agent_activities (lead_id, rep_id, type, body, meta)
    VALUES (p.lead_id, p.rep_id, 'stage_change', 'Owner approved the shop page', jsonb_build_object('to', 'active_partner'));
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.partner_on_lead_stage()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    IF NEW.stage = 'partner_onboarding' THEN
      PERFORM public.partner_create_from_lead(NEW.id);
    ELSIF NEW.stage = 'active_partner' THEN
      UPDATE public.partner_shops SET status = 'active'
       WHERE lead_id = NEW.id AND status = 'onboarding'
         AND (owner_approved_at IS NOT NULL OR auth.uid() IS NULL OR public.is_lead_admin());
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'partner_on_lead_stage failed for %: %', NEW.id, SQLERRM;
  END;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.partner_shops_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  IF auth.uid() IS NOT NULL AND NOT public.can_run_shop(OLD.id) THEN
    IF NEW.tier IS DISTINCT FROM OLD.tier OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.revenue_share_pct IS DISTINCT FROM OLD.revenue_share_pct OR NEW.partner_code IS DISTINCT FROM OLD.partner_code
       OR NEW.slug IS DISTINCT FROM OLD.slug OR NEW.rep_id IS DISTINCT FROM OLD.rep_id
       OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id OR NEW.lead_id IS DISTINCT FROM OLD.lead_id
       OR NEW.owner_approved_at IS DISTINCT FROM OLD.owner_approved_at OR NEW.joined_at IS DISTINCT FROM OLD.joined_at THEN
      RAISE EXCEPTION 'Only the MyCollectAI team can change program settings';
    END IF;
  END IF;
  -- Reps can't switch a shop on themselves: going active needs the owner's page approval or an admin.
  IF auth.uid() IS NOT NULL AND NOT public.is_lead_admin() THEN
    IF NEW.status = 'active' AND OLD.status IS DISTINCT FROM 'active' AND NEW.owner_approved_at IS NULL THEN
      RAISE EXCEPTION 'A shop goes live only after the owner approves its page';
    END IF;
    IF NEW.owner_approved_at IS DISTINCT FROM OLD.owner_approved_at AND NOT public.is_shop_owner(OLD.id) THEN
      RAISE EXCEPTION 'Only the shop owner can approve the page';
    END IF;
  END IF;
  IF NEW.status = 'active' AND NEW.joined_at IS NULL THEN NEW.joined_at := now(); END IF;
  RETURN NEW;
END $$;

DROP POLICY IF EXISTS "partner shops insert by admin or rep" ON public.partner_shops;
CREATE POLICY "partner shops insert by admin or rep" ON public.partner_shops FOR INSERT TO authenticated
  WITH CHECK (public.is_lead_admin() OR (public.is_sales_rep() AND rep_id = (select auth.uid()) AND status = 'onboarding' AND owner_approved_at IS NULL));