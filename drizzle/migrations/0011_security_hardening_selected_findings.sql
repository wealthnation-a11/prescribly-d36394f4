-- ============ Role / relationship lookups bound to the caller ============
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT ((_user_id = auth.uid()) OR coalesce(auth.role(), '') NOT IN ('anon', 'authenticated')) IS TRUE
     AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$function$;

CREATE OR REPLACE FUNCTION public.shares_care_relationship(_a uuid, _b uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT ((auth.uid() IN (_a, _b)) OR coalesce(auth.role(), '') NOT IN ('anon', 'authenticated')) IS TRUE
  AND (EXISTS (
    SELECT 1 FROM public.appointments a
    WHERE (a.doctor_id = _a AND a.patient_id = _b)
       OR (a.doctor_id = _b AND a.patient_id = _a)
  ) OR EXISTS (
    SELECT 1 FROM public.consultation_sessions s
    WHERE (s.doctor_id = _a AND s.patient_id = _b)
       OR (s.doctor_id = _b AND s.patient_id = _a)
  ))
$function$;

-- ============ Wellness points only for recorded activity ============
CREATE OR REPLACE FUNCTION public.award_wellness_points(_activity text, _qty integer DEFAULT 1)
 RETURNS TABLE(points integer, level integer, current_streak integer)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _unit int := 0;
  _cap int := 100;
  _add int := 0;
  _done int := 0;
  _today_awarded int := 0;
  _day timestamptz := date_trunc('day', now());
  _local date := (now() AT TIME ZONE 'Africa/Lagos')::date;
  _slept int := 0;
  _pts int; _lvl int; _streak int; _last date; _longest int;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;

  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM public.user_sleep_log sl
     WHERE sl.user_id = _uid AND GREATEST(sl.created_at, sl.updated_at) >= _day) THEN 1 ELSE 0 END
    INTO _slept;

  -- The server decides the value of each activity and counts it from the user's saved records;
  -- the quantity a caller claims is never trusted.
  CASE _activity
    WHEN 'water_slot' THEN
      _unit := 2; _cap := 30;
      SELECT count(*)::int INTO _done FROM public.hydration_slots h
       WHERE h.user_id = _uid AND h.status = 'taken' AND COALESCE(h.taken_at, h.updated_at) >= _day;
      _done := _done + COALESCE((SELECT max(hl.glasses_drank) FROM public.user_hydration_log hl
                                  WHERE hl.user_id = _uid AND hl.date IN (CURRENT_DATE, _local)), 0);
    WHEN 'medication_taken' THEN
      _unit := 5; _cap := 50;
      SELECT count(*)::int INTO _done FROM public.medication_doses d
       WHERE d.user_id = _uid AND d.status = 'taken' AND COALESCE(d.taken_at, d.updated_at) >= _day;
    WHEN 'meditation_minute' THEN
      _unit := 1; _cap := 30;
      SELECT COALESCE(sum(GREATEST(m.actual_minutes, 0)), 0)::int INTO _done FROM public.meditation_sessions m
       WHERE m.user_id = _uid AND m.completed AND COALESCE(m.ended_at, m.created_at) >= _day;
    WHEN 'sleep_logged' THEN
      _unit := 10; _cap := 10;
      _done := _slept;
    WHEN 'steps_1000' THEN
      _unit := 2; _cap := 30;
      SELECT COALESCE(max(st.step_count), 0) / 1000 INTO _done FROM public.user_steps st
       WHERE st.user_id = _uid AND st.date IN (CURRENT_DATE, _local);
    WHEN 'checkin' THEN
      _unit := 5; _cap := 25;
      SELECT count(*)::int INTO _done FROM public.user_daily_checkins c
       WHERE c.user_id = _uid AND c.created_at >= _day;
      _done := _done + _slept + (SELECT count(*)::int FROM public.meditation_sessions m
                                  WHERE m.user_id = _uid AND m.created_at >= _day);
    ELSE RAISE EXCEPTION 'unknown activity';
  END CASE;

  SELECT COALESCE(SUM(l.points),0) INTO _today_awarded
    FROM public.wellness_points_ledger l
   WHERE l.user_id = _uid AND l.activity = _activity
     AND l.awarded_at >= _day;
  _add := GREATEST(LEAST(_unit * COALESCE(_done, 0), _cap) - _today_awarded, 0);

  SELECT s.last_activity_date, s.current_streak, s.longest_streak
    INTO _last, _streak, _longest
    FROM public.wellness_streaks s WHERE s.user_id = _uid;

  IF _add > 0 THEN
    INSERT INTO public.wellness_points_ledger (user_id, activity, points)
    VALUES (_uid, _activity, _add);

    INSERT INTO public.user_points (user_id, points, level, updated_at)
    VALUES (_uid, _add, 1 + (_add / 100), now())
    ON CONFLICT (user_id) DO UPDATE
      SET points = public.user_points.points + _add,
          level = 1 + ((public.user_points.points + _add) / 100),
          updated_at = now()
    RETURNING public.user_points.points, public.user_points.level INTO _pts, _lvl;
  ELSE
    SELECT p.points, p.level INTO _pts, _lvl FROM public.user_points p WHERE p.user_id = _uid;
    _pts := COALESCE(_pts, 0);
    _lvl := COALESCE(_lvl, 1);
  END IF;

  -- The streak only moves on a day with recorded activity.
  IF COALESCE(_done, 0) > 0 THEN
    IF _last IS NULL THEN
      INSERT INTO public.wellness_streaks (user_id, current_streak, longest_streak, last_activity_date, total_active_days, updated_at)
      VALUES (_uid, 1, 1, CURRENT_DATE, 1, now())
      ON CONFLICT (user_id) DO UPDATE SET current_streak = 1, longest_streak = GREATEST(public.wellness_streaks.longest_streak,1),
        last_activity_date = CURRENT_DATE, total_active_days = public.wellness_streaks.total_active_days + 1, updated_at = now();
      _streak := 1;
    ELSIF _last < CURRENT_DATE THEN
      _streak := CASE WHEN _last = CURRENT_DATE - 1 THEN COALESCE(_streak,0) + 1 ELSE 1 END;
      UPDATE public.wellness_streaks
         SET current_streak = _streak,
             longest_streak = GREATEST(COALESCE(_longest,0), _streak),
             last_activity_date = CURRENT_DATE,
             total_active_days = COALESCE(total_active_days,0) + 1,
             updated_at = now()
       WHERE user_id = _uid;
    END IF;
  END IF;

  RETURN QUERY SELECT _pts, _lvl, COALESCE(_streak, 0);
END; $function$;

-- ============ Consultations: status can only follow the paid path ============
CREATE OR REPLACE FUNCTION public.guard_consultation_status()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'pending_payment' THEN
      RAISE EXCEPTION 'A new consultation starts as awaiting payment';
    END IF;
    NEW.payment_reference := NULL;
    NEW.started_at := NULL;
    NEW.ends_at := NULL;
    NEW.ended_at := NULL;
    RETURN NEW;
  END IF;

  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;
  -- 'paid' and 'waiting' are checked by their own guards.
  IF NEW.status IN ('paid', 'waiting', 'cancelled') THEN
    RETURN NEW;
  END IF;
  IF NEW.status IN ('active', 'completed', 'scheduled')
     AND OLD.status IN ('paid', 'waiting', 'active', 'scheduled') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'This consultation has not been paid for yet';
END;
$function$;

DROP TRIGGER IF EXISTS trg_guard_consultation_status ON public.consultation_sessions;
CREATE TRIGGER trg_guard_consultation_status
  BEFORE INSERT OR UPDATE ON public.consultation_sessions
  FOR EACH ROW EXECUTE FUNCTION public.guard_consultation_status();

-- ============ Free access is granted by administrators only ============
CREATE OR REPLACE FUNCTION public.guard_profile_free_access()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.is_legacy := false;
  ELSIF NEW.is_legacy IS DISTINCT FROM OLD.is_legacy THEN
    RAISE EXCEPTION 'Free access is managed by the platform';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_guard_profile_free_access ON public.profiles;
CREATE TRIGGER trg_guard_profile_free_access
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_free_access();

-- ============ Approval / verification fields are administrator-only ============
CREATE OR REPLACE FUNCTION public.guard_pharmacy_approval()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending'; NEW.is_active := false; NEW.admin_notes := NULL;
    NEW.rating := 0; NEW.review_count := 0;
  ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes OR NEW.rating IS DISTINCT FROM OLD.rating
     OR NEW.review_count IS DISTINCT FROM OLD.review_count OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN
    RAISE EXCEPTION 'Pharmacy approval is managed by the platform';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS trg_guard_pharmacy_approval ON public.pharmacies;
CREATE TRIGGER trg_guard_pharmacy_approval BEFORE INSERT OR UPDATE ON public.pharmacies
  FOR EACH ROW EXECUTE FUNCTION public.guard_pharmacy_approval();

CREATE OR REPLACE FUNCTION public.guard_logistics_approval()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending'; NEW.is_active := false; NEW.admin_notes := NULL; NEW.rating := 0;
  ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes OR NEW.rating IS DISTINCT FROM OLD.rating
     OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN
    RAISE EXCEPTION 'Delivery company approval is managed by the platform';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS trg_guard_logistics_approval ON public.logistics_companies;
CREATE TRIGGER trg_guard_logistics_approval BEFORE INSERT OR UPDATE ON public.logistics_companies
  FOR EACH ROW EXECUTE FUNCTION public.guard_logistics_approval();

CREATE OR REPLACE FUNCTION public.guard_facility_verification()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.is_verified := false;
  ELSIF NEW.is_verified IS DISTINCT FROM OLD.is_verified OR NEW.admin_user_id IS DISTINCT FROM OLD.admin_user_id THEN
    RAISE EXCEPTION 'Facility verification is managed by the platform';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS trg_guard_facility_verification ON public.facilities;
CREATE TRIGGER trg_guard_facility_verification BEFORE INSERT OR UPDATE ON public.facilities
  FOR EACH ROW EXECUTE FUNCTION public.guard_facility_verification();

CREATE OR REPLACE FUNCTION public.guard_herbal_practitioner_verification()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.is_verified := false; NEW.rating := 0; NEW.total_reviews := 0;
  ELSIF NEW.is_verified IS DISTINCT FROM OLD.is_verified OR NEW.rating IS DISTINCT FROM OLD.rating
     OR NEW.total_reviews IS DISTINCT FROM OLD.total_reviews OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Practitioner verification is managed by the platform';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS trg_guard_herbal_practitioner_verification ON public.herbal_practitioners;
CREATE TRIGGER trg_guard_herbal_practitioner_verification BEFORE INSERT OR UPDATE ON public.herbal_practitioners
  FOR EACH ROW EXECUTE FUNCTION public.guard_herbal_practitioner_verification();

CREATE OR REPLACE FUNCTION public.guard_herbal_content_approval()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.is_approved := false;
  ELSIF NEW.is_approved IS DISTINCT FROM OLD.is_approved OR NEW.practitioner_id IS DISTINCT FROM OLD.practitioner_id THEN
    RAISE EXCEPTION 'Approval is managed by the platform';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS trg_guard_herbal_remedy_approval ON public.herbal_remedies;
CREATE TRIGGER trg_guard_herbal_remedy_approval BEFORE INSERT OR UPDATE ON public.herbal_remedies
  FOR EACH ROW EXECUTE FUNCTION public.guard_herbal_content_approval();
DROP TRIGGER IF EXISTS trg_guard_herbal_article_approval ON public.herbal_articles;
CREATE TRIGGER trg_guard_herbal_article_approval BEFORE INSERT OR UPDATE ON public.herbal_articles
  FOR EACH ROW EXECUTE FUNCTION public.guard_herbal_content_approval();

-- ============ Subscriptions change only through payments and administrators ============
DROP POLICY IF EXISTS sub_ins ON public.subscriptions;
DROP POLICY IF EXISTS sub_upd ON public.subscriptions;

-- ============ Pharmacy orders: totals and delivery progress are not customer-editable ============
CREATE OR REPLACE FUNCTION public.guard_pharmacy_order_customer_writes()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _item jsonb; _items jsonb := '[]'::jsonb; _total numeric := 0; _price numeric; _name text;
BEGIN
  -- Platform jobs, delivery sync (nested trigger) and administrators are trusted.
  IF auth.uid() IS NULL OR pg_trigger_depth() > 1 OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.status := 'placed';
    NEW.rider_name := NULL;
    NEW.rider_phone := NULL;
    IF jsonb_typeof(NEW.items) = 'array' THEN
      FOR _item IN SELECT * FROM jsonb_array_elements(NEW.items) LOOP
        _name := lower(trim(coalesce(_item->>'name', '')));
        _price := NULL;
        IF _name <> '' AND NEW.pharmacy_id IS NOT NULL THEN
          SELECT i.unit_price INTO _price
            FROM public.pharmacy_inventory i
           WHERE i.pharmacy_id = NEW.pharmacy_id
             AND lower(trim(i.drug_name)) <> ''
             AND (lower(trim(i.drug_name)) = _name OR position(lower(trim(i.drug_name)) in _name) > 0)
           ORDER BY (lower(trim(i.drug_name)) = _name) DESC, i.created_at
           LIMIT 1;
        END IF;
        _price := GREATEST(COALESCE(_price, 0), 0);
        _total := _total + _price;
        _items := _items || jsonb_build_array(jsonb_build_object(
          'name', left(coalesce(_item->>'name', ''), 200),
          'price', _price,
          'inStock', CASE WHEN jsonb_typeof(_item->'inStock') = 'boolean' THEN (_item->>'inStock')::boolean ELSE false END,
          'priceKnown', _price > 0));
      END LOOP;
    END IF;
    NEW.items := _items;
    -- Medicines from the pharmacy's price list plus the flat delivery fee.
    NEW.total_amount := _total + 1000;
    RETURN NEW;
  END IF;

  -- The pharmacy that owns the order manages its progress.
  IF OLD.pharmacy_id IS NOT NULL AND public.is_pharmacy_owner(OLD.pharmacy_id) THEN
    RETURN NEW;
  END IF;

  IF NEW.total_amount IS DISTINCT FROM OLD.total_amount OR NEW.items IS DISTINCT FROM OLD.items
     OR NEW.pharmacy_id IS DISTINCT FROM OLD.pharmacy_id OR NEW.patient_id IS DISTINCT FROM OLD.patient_id
     OR NEW.rider_name IS DISTINCT FROM OLD.rider_name OR NEW.rider_phone IS DISTINCT FROM OLD.rider_phone THEN
    RAISE EXCEPTION 'Order details are managed by the pharmacy';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (NEW.status = 'cancelled' AND OLD.status = 'placed') THEN
    RAISE EXCEPTION 'Order progress is updated by the pharmacy';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS trg_guard_pharmacy_order_customer_writes ON public.pharmacy_orders;
CREATE TRIGGER trg_guard_pharmacy_order_customer_writes BEFORE INSERT OR UPDATE ON public.pharmacy_orders
  FOR EACH ROW EXECUTE FUNCTION public.guard_pharmacy_order_customer_writes();

-- ============ Messages need a paid consultation (or staff / free access) ============
CREATE OR REPLACE FUNCTION public.can_send_message(_receiver uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(), 'admin')
    OR (public.is_approved_doctor(_receiver)
        AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.is_legacy))
    OR EXISTS (
      SELECT 1 FROM public.consultation_payments cp
       WHERE cp.status = 'completed'
         AND ((cp.patient_id = auth.uid() AND cp.doctor_id = _receiver)
           OR (cp.doctor_id = auth.uid() AND cp.patient_id = _receiver)))
    OR EXISTS (
      SELECT 1 FROM public.consultation_sessions s
       WHERE s.status IN ('paid', 'waiting', 'active', 'completed', 'scheduled')
         AND ((s.patient_id = auth.uid() AND s.doctor_id = _receiver)
           OR (s.doctor_id = auth.uid() AND s.patient_id = _receiver)))
    OR (public.is_approved_doctor(auth.uid()) AND public.shares_care_relationship(auth.uid(), _receiver))
  )
$function$;

DROP POLICY IF EXISTS msg_ins ON public.messages;
CREATE POLICY msg_ins ON public.messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = (select auth.uid()) AND public.can_send_message(receiver_id));

-- ============ Secret Chats: the PIN is enforced by the database ============
CREATE TABLE IF NOT EXISTS public.secret_chat_unlocks (
  user_id uuid PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
GRANT ALL ON public.secret_chat_unlocks TO service_role;
REVOKE ALL ON public.secret_chat_unlocks FROM anon, authenticated;
ALTER TABLE public.secret_chat_unlocks ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.secret_chats_unlocked()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.secret_chat_unlocks u
                  WHERE u.user_id = auth.uid() AND u.expires_at > now())
$function$;

CREATE OR REPLACE FUNCTION public.lock_secret_chats()
 RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'public'
AS $function$
  DELETE FROM public.secret_chat_unlocks WHERE user_id = auth.uid()
$function$;

CREATE OR REPLACE FUNCTION public.verify_secret_pin(_pin text)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions'
AS $function$
DECLARE h TEXT;
BEGIN
  IF auth.uid() IS NULL THEN RETURN FALSE; END IF;
  SELECT pin_hash INTO h FROM public.women_secret_pin WHERE user_id = auth.uid();
  IF h IS NULL OR _pin IS NULL THEN RETURN FALSE; END IF;
  IF h = extensions.crypt(_pin, h) THEN
    INSERT INTO public.secret_chat_unlocks (user_id, expires_at)
    VALUES (auth.uid(), now() + interval '60 minutes')
    ON CONFLICT (user_id) DO UPDATE SET expires_at = EXCLUDED.expires_at;
    RETURN TRUE;
  END IF;
  RETURN FALSE;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_secret_pin(_pin text)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  IF _pin IS NULL OR length(_pin) < 4 OR length(_pin) > 12 THEN RAISE EXCEPTION 'invalid pin'; END IF;
  -- An existing PIN can only be replaced while the chats are unlocked with it.
  IF EXISTS (SELECT 1 FROM public.women_secret_pin WHERE user_id = auth.uid())
     AND NOT public.secret_chats_unlocked() THEN
    RAISE EXCEPTION 'Enter your current PIN first';
  END IF;
  INSERT INTO public.women_secret_pin(user_id, pin_hash)
  VALUES (auth.uid(), extensions.crypt(_pin, extensions.gen_salt('bf', 10)))
  ON CONFLICT (user_id) DO UPDATE SET pin_hash = EXCLUDED.pin_hash, updated_at = now();
  INSERT INTO public.secret_chat_unlocks (user_id, expires_at)
  VALUES (auth.uid(), now() + interval '60 minutes')
  ON CONFLICT (user_id) DO UPDATE SET expires_at = EXCLUDED.expires_at;
  RETURN TRUE;
END;
$function$;

-- The PIN itself is only reachable through the functions above.
DROP POLICY IF EXISTS wsp_own_manage ON public.women_secret_pin;

DROP POLICY IF EXISTS scm_own ON public.secret_chat_messages;
CREATE POLICY scm_own ON public.secret_chat_messages FOR ALL TO authenticated
  USING (user_id = (select auth.uid()) AND (select public.secret_chats_unlocked()))
  WITH CHECK (user_id = (select auth.uid()) AND (select public.secret_chats_unlocked()));

DROP POLICY IF EXISTS scs_own ON public.secret_chat_sessions;
CREATE POLICY scs_own ON public.secret_chat_sessions FOR ALL TO authenticated
  USING (user_id = (select auth.uid()) AND (select public.secret_chats_unlocked()))
  WITH CHECK (user_id = (select auth.uid()) AND (select public.secret_chats_unlocked()));

-- ============ Partner invitations: only for emails proven with the emailed code ============
CREATE OR REPLACE FUNCTION public.claim_verified_partner_invites(_user_id uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _email text; _ok boolean;
BEGIN
  SELECT lower(u.email), coalesce(u.raw_app_meta_data->>'email_code_verified', '') = 'true'
    INTO _email, _ok
    FROM auth.users u WHERE u.id = _user_id;
  IF NOT coalesce(_ok, false) OR _email IS NULL THEN RETURN; END IF;

  UPDATE public.women_partner_access
     SET partner_user_id = _user_id
   WHERE partner_user_id IS NULL
     AND lower(partner_email) = _email;
  IF FOUND THEN
    UPDATE public.profiles SET womens_health_access = true WHERE user_id = _user_id;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.claim_partner_invites()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public.claim_verified_partner_invites(NEW.user_id);
  RETURN NEW;
END; $function$;

CREATE OR REPLACE FUNCTION public.can_view_women_data(_owner uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL AND (
    _owner = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.women_partner_access wpa
      WHERE wpa.owner_id = _owner
        AND wpa.status = 'active'
        AND wpa.partner_user_id = auth.uid()
    )
  )
$function$;

DROP POLICY IF EXISTS "Partners can view their invitations" ON public.women_partner_access;
CREATE POLICY "Partners can view their invitations" ON public.women_partner_access
  FOR SELECT TO authenticated USING (partner_user_id = (select auth.uid()));

-- ============ Assistant chat history is written by the server only ============
DROP POLICY IF EXISTS acm_own ON public.ai_chat_messages;
CREATE POLICY acm_own_read ON public.ai_chat_messages FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY acm_own_delete ON public.ai_chat_messages FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
CREATE INDEX IF NOT EXISTS ai_chat_messages_user_created_idx ON public.ai_chat_messages (user_id, created_at DESC);

-- ============ Pharmacy chat files: readable by the two sides of the order ============
DROP POLICY IF EXISTS "pharmacy_chat_participants_read_uploads" ON storage.objects;
CREATE POLICY "pharmacy_chat_participants_read_uploads" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'chat-files'
    AND (storage.foldername(name))[2] = 'pharmacy'
    AND EXISTS (
      SELECT 1 FROM public.pharmacy_orders o
       WHERE o.id::text = (storage.foldername(name))[3]
         AND (o.patient_id = (select auth.uid()) OR public.is_pharmacy_owner(o.pharmacy_id))
    )
  );

-- ============ Function access ============
REVOKE EXECUTE ON FUNCTION public.can_send_message(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_send_message(uuid) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.secret_chats_unlocked() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.secret_chats_unlocked() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.lock_secret_chats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lock_secret_chats() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.claim_verified_partner_invites(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_verified_partner_invites(uuid) TO service_role;
REVOKE EXECUTE ON FUNCTION public.guard_consultation_status() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_profile_free_access() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_pharmacy_approval() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_logistics_approval() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_facility_verification() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_herbal_practitioner_verification() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_herbal_content_approval() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_pharmacy_order_customer_writes() FROM PUBLIC, anon, authenticated;