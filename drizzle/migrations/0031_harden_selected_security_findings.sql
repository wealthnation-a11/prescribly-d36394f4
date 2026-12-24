CREATE OR REPLACE FUNCTION public.award_wellness_points(_activity text, _qty integer DEFAULT 1)
 RETURNS TABLE(points integer, level integer, current_streak integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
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
     WHERE sl.user_id = _uid AND GREATEST(sl.created_at, sl.updated_at) >= _day
       AND sl.date >= CURRENT_DATE - 1 AND sl.date <= CURRENT_DATE + 1
       AND sl.hours_slept BETWEEN 1 AND 16) THEN 1 ELSE 0 END
    INTO _slept;

  -- The server decides the value of each activity and counts it from the user's saved records;
  -- the quantity a caller claims is never trusted.
  CASE _activity
    WHEN 'water_slot' THEN
      _unit := 2; _cap := 30;
      SELECT count(*)::int INTO _done FROM public.hydration_slots h
       WHERE h.user_id = _uid AND h.status = 'taken' AND COALESCE(h.taken_at, h.updated_at) >= _day;
      _done := _done + COALESCE((SELECT LEAST(max(hl.glasses_drank), 20) FROM public.user_hydration_log hl
                                  WHERE hl.user_id = _uid AND hl.date IN (CURRENT_DATE, _local)), 0);
    WHEN 'medication_taken' THEN
      _unit := 5; _cap := 50;
      SELECT count(*)::int INTO _done FROM public.medication_doses d
       WHERE d.user_id = _uid AND d.status = 'taken' AND COALESCE(d.taken_at, d.updated_at) >= _day
         AND d.scheduled_at >= _day - interval '2 days' AND d.scheduled_at <= now() + interval '2 hours';
    WHEN 'meditation_minute' THEN
      _unit := 1; _cap := 30;
      SELECT COALESCE(sum(LEAST(GREATEST(m.actual_minutes, 0), 180)), 0)::int INTO _done FROM public.meditation_sessions m
       WHERE m.user_id = _uid AND m.completed AND m.created_at >= _day;
    WHEN 'sleep_logged' THEN
      _unit := 10; _cap := 10;
      _done := _slept;
    WHEN 'steps_1000' THEN
      _unit := 2; _cap := 30;
      -- A day's count above what a person can walk is not rewarded beyond that.
      SELECT LEAST(COALESCE(max(st.step_count), 0), 60000) / 1000 INTO _done FROM public.user_steps st
       WHERE st.user_id = _uid AND st.date IN (CURRENT_DATE, _local);
    WHEN 'checkin' THEN
      _unit := 5; _cap := 25;
      SELECT count(*)::int INTO _done FROM public.user_daily_checkins c
       WHERE c.user_id = _uid AND c.created_at >= _day;
      -- Only a finished sitting of at least a minute counts as a check-in.
      _done := _done + _slept + (SELECT count(*)::int FROM public.meditation_sessions m
                                  WHERE m.user_id = _uid AND m.completed
                                    AND COALESCE(m.actual_minutes, 0) >= 1
                                    AND m.created_at >= _day);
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

CREATE OR REPLACE FUNCTION public.record_steps(p_delta integer, p_goal integer, p_date date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid uuid:=auth.uid(); total integer;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to save steps'; END IF;
 IF p_delta IS NULL OR p_delta<0 OR p_delta>60000 OR p_goal IS NULL OR p_goal<1000 OR p_goal>60000 THEN RAISE EXCEPTION 'Invalid step count or goal'; END IF;
 IF p_date IS NULL OR p_date<CURRENT_DATE-1 OR p_date>CURRENT_DATE+1 THEN RAISE EXCEPTION 'Invalid walking date'; END IF;
 PERFORM set_config('app.steps_rpc', '1', true);
 INSERT INTO public.user_steps(user_id,date,step_count,goal,goal_reached) VALUES(uid,p_date,p_delta,p_goal,p_delta>=p_goal)
 ON CONFLICT(user_id,date) DO UPDATE SET step_count=least(60000,public.user_steps.step_count+excluded.step_count),goal=p_goal,goal_reached=least(60000,public.user_steps.step_count+excluded.step_count)>=p_goal RETURNING step_count INTO total;
 RETURN total;
END $function$;

CREATE OR REPLACE FUNCTION public.guard_appointment_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending';
    NEW.payment_status := 'pending';
    NEW.payment_reference := NULL;
    RETURN NEW;
  END IF;
  IF NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN
    RAISE EXCEPTION 'The patient of an appointment cannot be changed';
  END IF;
  IF NEW.doctor_id IS DISTINCT FROM OLD.doctor_id AND auth.uid() IS DISTINCT FROM OLD.patient_id THEN
    RAISE EXCEPTION 'The doctor of an appointment cannot be changed';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status IN ('completed', 'cancelled') THEN
      RAISE EXCEPTION 'A finished appointment cannot be reopened';
    END IF;
    IF auth.uid() = OLD.doctor_id AND public.is_approved_doctor(auth.uid()) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Only the doctor or the platform team can change an appointment status';
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.guard_consultation_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'pending_payment' THEN
      RAISE EXCEPTION 'A new consultation starts as awaiting payment';
    END IF;
    IF NEW.doctor_id IS NOT NULL
       AND (NEW.doctor_id = NEW.patient_id OR NOT public.is_approved_doctor(NEW.doctor_id)) THEN
      RAISE EXCEPTION 'Choose an approved doctor for this consultation';
    END IF;
    NEW.payment_reference := NULL;
    NEW.started_at := NULL;
    NEW.ends_at := NULL;
    NEW.ended_at := NULL;
    NEW.patient_joined_at := NULL;
    RETURN NEW;
  END IF;

  IF NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN
    RAISE EXCEPTION 'The patient of a consultation cannot be changed';
  END IF;

  IF NEW.doctor_id IS DISTINCT FROM OLD.doctor_id THEN
    IF OLD.doctor_id IS NULL AND NEW.doctor_id = auth.uid()
       AND NEW.doctor_id <> NEW.patient_id AND public.is_approved_doctor(auth.uid()) THEN
      NULL; -- an approved doctor picks up a waiting patient
    ELSIF auth.uid() = OLD.patient_id AND OLD.status = 'pending_payment'
       AND (NEW.doctor_id IS NULL
            OR (NEW.doctor_id <> NEW.patient_id AND public.is_approved_doctor(NEW.doctor_id))) THEN
      NULL; -- the patient may still choose a doctor before paying
    ELSE
      RAISE EXCEPTION 'The doctor of this consultation cannot be changed';
    END IF;
  END IF;

  IF NEW.fee IS DISTINCT FROM OLD.fee AND OLD.status IS DISTINCT FROM 'pending_payment' THEN
    RAISE EXCEPTION 'The fee cannot be changed after payment';
  END IF;

  -- Only the patient can record that they joined, once, in a paid session; the server stamps the time.
  IF NEW.patient_joined_at IS DISTINCT FROM OLD.patient_joined_at THEN
    IF OLD.patient_joined_at IS NULL AND auth.uid() = OLD.patient_id
       AND OLD.status IN ('paid', 'waiting', 'active', 'scheduled') THEN
      NEW.patient_joined_at := now();
    ELSE
      NEW.patient_joined_at := OLD.patient_joined_at;
    END IF;
  END IF;

  -- The start is stamped by the server the first time a paid session is opened.
  IF OLD.started_at IS NOT NULL THEN
    IF NEW.started_at IS DISTINCT FROM OLD.started_at THEN
      RAISE EXCEPTION 'A consultation cannot be re-started';
    END IF;
  ELSIF NEW.started_at IS NOT NULL THEN
    IF OLD.status NOT IN ('paid', 'waiting', 'active', 'scheduled') THEN
      RAISE EXCEPTION 'This consultation has not been paid for yet';
    END IF;
    NEW.started_at := now();
  END IF;

  -- The end is stamped by the server at completion and cannot be set or moved otherwise.
  IF NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed' THEN
    IF OLD.started_at IS NULL OR now() <= OLD.started_at THEN
      RAISE EXCEPTION 'A consultation can only be completed after it has started';
    END IF;
    IF auth.uid() = OLD.doctor_id AND now() < OLD.started_at + interval '2 minutes' THEN
      RAISE EXCEPTION 'A consultation can be closed by the doctor two minutes after it starts';
    END IF;
    IF auth.uid() = OLD.doctor_id AND OLD.patient_joined_at IS NULL THEN
      RAISE EXCEPTION 'The patient has not joined this consultation yet';
    END IF;
    NEW.ended_at := now();
  ELSE
    NEW.ended_at := OLD.ended_at;
  END IF;

  -- The clock is set by the server: 20 minutes from the start. Only the doctor can
  -- lengthen it, and never past 30 minutes in total.
  IF NEW.started_at IS NULL THEN
    NEW.ends_at := NULL;
  ELSIF OLD.ends_at IS NULL THEN
    NEW.ends_at := NEW.started_at + interval '20 minutes';
  ELSIF NEW.ends_at IS DISTINCT FROM OLD.ends_at THEN
    IF auth.uid() = OLD.doctor_id
       AND OLD.status IN ('paid', 'waiting', 'active', 'scheduled')
       AND NEW.ends_at > OLD.ends_at
       AND NEW.ends_at <= NEW.started_at + interval '30 minutes' THEN
      NULL;
    ELSE
      RAISE EXCEPTION 'Only the doctor can extend a consultation, up to 30 minutes in total';
    END IF;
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
END $function$;

CREATE OR REPLACE FUNCTION public.guard_delivery_order_writes()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  _stages text[] := ARRAY['assigned','accepted','picked_up','in_transit','delivered'];
  _old int; _new int;
  _order_patient uuid; _order_pharmacy uuid;
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  -- A new delivery always starts at the first step.
  IF TG_OP = 'INSERT' THEN
    -- A delivery is only arranged for an order placed with the same pharmacy,
    -- and it always belongs to that order's customer.
    SELECT o.patient_id, o.pharmacy_id INTO _order_patient, _order_pharmacy
      FROM public.pharmacy_orders o WHERE o.id = NEW.order_id;
    IF NOT FOUND OR _order_pharmacy IS DISTINCT FROM NEW.pharmacy_id THEN
      RAISE EXCEPTION 'This order does not belong to your pharmacy';
    END IF;
    NEW.patient_id := _order_patient;
    NEW.status := 'assigned';
    NEW.delivered_at := NULL;
    RETURN NEW;
  END IF;

  IF NEW.order_id IS DISTINCT FROM OLD.order_id OR NEW.pharmacy_id IS DISTINCT FROM OLD.pharmacy_id
     OR NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN
    RAISE EXCEPTION 'A delivery cannot be moved to another order';
  END IF;

  -- The pharmacy that arranged the delivery sets the company and the fee, and may
  -- hand an unfinished delivery to a company again. It cannot move it forward.
  IF public.is_pharmacy_owner(OLD.pharmacy_id) THEN
    IF NEW.status IS DISTINCT FROM OLD.status
       AND (NEW.status IS DISTINCT FROM 'assigned' OR OLD.status = 'delivered') THEN
      RAISE EXCEPTION 'Only the delivery company can move a delivery forward, using the customer''s code to complete it';
    END IF;
    NEW.delivered_at := OLD.delivered_at;
    RETURN NEW;
  END IF;

  IF NEW.delivery_fee IS DISTINCT FROM OLD.delivery_fee
     OR NEW.logistics_company_id IS DISTINCT FROM OLD.logistics_company_id
     OR NEW.pickup_address IS DISTINCT FROM OLD.pickup_address
     OR NEW.delivery_address IS DISTINCT FROM OLD.delivery_address
     OR NEW.recipient_name IS DISTINCT FROM OLD.recipient_name
     OR NEW.recipient_phone IS DISTINCT FROM OLD.recipient_phone
     OR NEW.assigned_at IS DISTINCT FROM OLD.assigned_at THEN
    RAISE EXCEPTION 'The delivery fee and addresses are set by the pharmacy';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    _old := array_position(_stages, OLD.status);
    _new := array_position(_stages, NEW.status);
    IF _old IS NULL OR _new IS NULL OR _new <> _old + 1 THEN
      RAISE EXCEPTION 'A delivery moves one step at a time';
    END IF;
    IF NEW.status = 'delivered' THEN
      IF current_setting('app.delivery_confirmed', true) IS DISTINCT FROM OLD.id::text THEN
        RAISE EXCEPTION 'Enter the code the customer gives you to complete this delivery';
      END IF;
      NEW.delivered_at := now();
    END IF;
  END IF;
  IF NEW.status IS NOT DISTINCT FROM OLD.status OR NEW.status <> 'delivered' THEN
    NEW.delivered_at := OLD.delivered_at;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.guard_pharmacy_order_customer_writes()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _item jsonb; _items jsonb := '[]'::jsonb; _total numeric := 0; _price numeric; _name text;
  _stages text[] := ARRAY['placed','confirmed','dispatched','delivered'];
  _old int; _new int;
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

  -- Nobody but an administrator rewrites what was ordered, what it costs or whose it is.
  IF NEW.total_amount IS DISTINCT FROM OLD.total_amount OR NEW.items IS DISTINCT FROM OLD.items
     OR NEW.pharmacy_id IS DISTINCT FROM OLD.pharmacy_id OR NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN
    RAISE EXCEPTION 'Order details and totals cannot be changed after the order is placed';
  END IF;

  -- The pharmacy that owns the order manages its progress.
  IF OLD.pharmacy_id IS NOT NULL AND public.is_pharmacy_owner(OLD.pharmacy_id) THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF OLD.status IN ('delivered', 'cancelled') THEN
        RAISE EXCEPTION 'A finished order cannot be reopened';
      END IF;
      IF NEW.status IS DISTINCT FROM 'cancelled' THEN
        _old := array_position(_stages, OLD.status);
        _new := array_position(_stages, NEW.status);
        IF _old IS NULL OR _new IS NULL OR _new <> _old + 1 THEN
          RAISE EXCEPTION 'An order moves forward one step at a time';
        END IF;
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.rider_name IS DISTINCT FROM OLD.rider_name OR NEW.rider_phone IS DISTINCT FROM OLD.rider_phone THEN
    RAISE EXCEPTION 'Order details are managed by the pharmacy';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (NEW.status = 'cancelled' AND OLD.status = 'placed') THEN
    RAISE EXCEPTION 'Order progress is updated by the pharmacy';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.guard_doctor_verification()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF (TG_OP = 'INSERT' AND NEW.verification_status <> 'pending')
     OR (TG_OP = 'UPDATE' AND NEW.verification_status IS DISTINCT FROM OLD.verification_status) THEN
    IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
      RAISE EXCEPTION 'Only administrators can change doctor verification status';
    END IF;
  END IF;

  -- Ratings are recalculated from reviews (nested trigger); nobody edits them directly.
  IF auth.uid() IS NOT NULL AND pg_trigger_depth() <= 1 AND NOT public.has_role(auth.uid(), 'admin') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.rating := 0;
      NEW.total_reviews := 0;
    ELSIF NEW.rating IS DISTINCT FROM OLD.rating
       OR NEW.total_reviews IS DISTINCT FROM OLD.total_reviews
       OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Ratings are calculated from patient reviews';
    END IF;
  END IF;
  -- Fees stay inside the platform's limits; the booking price is copied from them.
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin')
     AND (TG_OP = 'INSERT'
          OR NEW.consultation_fee IS DISTINCT FROM OLD.consultation_fee
          OR NEW.home_service_fee IS DISTINCT FROM OLD.home_service_fee) THEN
    IF COALESCE(NEW.consultation_fee, 0) < 0 OR COALESCE(NEW.consultation_fee, 0) > 100000
       OR COALESCE(NEW.home_service_fee, 0) < 0 OR COALESCE(NEW.home_service_fee, 0) > 500000 THEN
      RAISE EXCEPTION 'Fees must be between 0 and 100,000 for a consultation and up to 500,000 for a home visit';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;


-- Blog comments: the author's address and the time come from the signed-in account.
CREATE OR REPLACE FUNCTION public.guard_blog_comment_author()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF COALESCE(auth.jwt() ->> 'email', '') = '' THEN
    RAISE EXCEPTION 'Sign in to comment';
  END IF;
  NEW.author_email := auth.jwt() ->> 'email';
  NEW.created_at := now();
  IF NOT public.has_role(auth.uid(), 'admin') THEN NEW.approved := false; END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_guard_blog_comment_author ON public.blog_comments;
CREATE TRIGGER trg_guard_blog_comment_author BEFORE INSERT ON public.blog_comments
  FOR EACH ROW EXECUTE FUNCTION public.guard_blog_comment_author();

DROP POLICY IF EXISTS bc_pub_read ON public.blog_comments;
CREATE POLICY bc_pub_read ON public.blog_comments FOR SELECT
  USING (approved = true AND EXISTS (
    SELECT 1 FROM public.blog_posts p WHERE p.id = blog_comments.post_id AND p.published IS TRUE));

-- Medication approvals stay with the same patient and doctor.
CREATE OR REPLACE FUNCTION public.guard_drug_approval_parties()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  IF NEW.patient_id IS DISTINCT FROM OLD.patient_id OR NEW.doctor_id IS DISTINCT FROM OLD.doctor_id THEN
    RAISE EXCEPTION 'A medication approval cannot be moved to another patient or doctor';
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_guard_drug_approval_parties ON public.pending_drug_approvals;
CREATE TRIGGER trg_guard_drug_approval_parties BEFORE UPDATE ON public.pending_drug_approvals
  FOR EACH ROW EXECUTE FUNCTION public.guard_drug_approval_parties();

-- Consultation messages: the other person may only mark a message as read.
CREATE OR REPLACE FUNCTION public.guard_consultation_message_edit()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.session_id IS DISTINCT FROM OLD.session_id
     OR NEW.sender_id IS DISTINCT FROM OLD.sender_id OR NEW.sender_role IS DISTINCT FROM OLD.sender_role
     OR NEW.message_type IS DISTINCT FROM OLD.message_type OR NEW.content IS DISTINCT FROM OLD.content
     OR NEW.image_url IS DISTINCT FROM OLD.image_url OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'A sent message cannot be changed';
  END IF;
  IF NEW.read_at IS DISTINCT FROM OLD.read_at THEN
    IF OLD.read_at IS NULL AND NEW.read_at IS NOT NULL AND auth.uid() <> OLD.sender_id THEN
      NEW.read_at := now();
    ELSE
      NEW.read_at := OLD.read_at;
    END IF;
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_guard_consultation_message_edit ON public.consultation_messages;
CREATE TRIGGER trg_guard_consultation_message_edit BEFORE UPDATE ON public.consultation_messages
  FOR EACH ROW EXECUTE FUNCTION public.guard_consultation_message_edit();

-- Call records keep the people and the appointment they were created with.
CREATE OR REPLACE FUNCTION public.guard_call_session_parties()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  IF NEW.caller_id IS DISTINCT FROM OLD.caller_id OR NEW.receiver_id IS DISTINCT FROM OLD.receiver_id
     OR NEW.appointment_id IS DISTINCT FROM OLD.appointment_id THEN
    RAISE EXCEPTION 'The people on a call record cannot be changed';
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_guard_call_session_parties ON public.call_sessions;
CREATE TRIGGER trg_guard_call_session_parties BEFORE UPDATE ON public.call_sessions
  FOR EACH ROW EXECUTE FUNCTION public.guard_call_session_parties();

-- Schedules are shown only for approved doctors (and to the doctor who owns them).
DROP POLICY IF EXISTS da_pub ON public.doctor_availability;
CREATE POLICY da_read ON public.doctor_availability FOR SELECT TO authenticated
  USING (public.is_approved_doctor(doctor_id) OR doctor_id = (SELECT auth.uid()));

-- Facilities: the public sees verified listings only.
CREATE OR REPLACE FUNCTION public.my_facility_ids()
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT s.facility_id FROM public.facility_staff s
   WHERE s.user_id = auth.uid() AND COALESCE(s.is_active, true)
$fn$;
REVOKE EXECUTE ON FUNCTION public.my_facility_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_facility_ids() TO authenticated, service_role;
DROP POLICY IF EXISTS fac_pub ON public.facilities;
CREATE POLICY fac_pub ON public.facilities FOR SELECT TO anon USING (is_verified IS TRUE);
CREATE POLICY fac_read ON public.facilities FOR SELECT TO authenticated
  USING (is_verified IS TRUE OR admin_user_id = (SELECT auth.uid())
         OR id IN (SELECT public.my_facility_ids()));

-- Activity records are dated by the server.
CREATE OR REPLACE FUNCTION public.stamp_analytics_event_time()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
BEGIN
  IF auth.uid() IS NOT NULL THEN NEW.created_at := now(); END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_stamp_analytics_event_time ON public.analytics_events;
CREATE TRIGGER trg_stamp_analytics_event_time BEFORE INSERT ON public.analytics_events
  FOR EACH ROW EXECUTE FUNCTION public.stamp_analytics_event_time();

-- Phone alerts are only ever sent to the browser makers' own alert services.
CREATE OR REPLACE FUNCTION public.guard_push_subscription_endpoint()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
BEGIN
  IF NEW.p256dh = 'native-android' THEN
    -- A phone app registers a device token, never a web address.
    IF NEW.endpoint IS NULL OR char_length(NEW.endpoint) > 4096 OR NEW.endpoint ~ '[/:@?#[:space:]]' THEN
      RAISE EXCEPTION 'Invalid device registration';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.endpoint IS NULL OR char_length(NEW.endpoint) > 1000 OR NEW.endpoint !~
     '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)(:443)?/[^[:space:]]*$' THEN
    RAISE EXCEPTION 'Invalid device registration';
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_guard_push_subscription_endpoint ON public.push_subscriptions;
CREATE TRIGGER trg_guard_push_subscription_endpoint BEFORE INSERT OR UPDATE ON public.push_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.guard_push_subscription_endpoint();

-- Wellness records that earn points.
-- Steps change only through record_steps.
CREATE OR REPLACE FUNCTION public.guard_user_steps_writes()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
BEGIN
  IF auth.uid() IS NULL OR current_setting('app.steps_rpc', true) = '1' THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.step_count := 0;
    NEW.goal_reached := false;
  ELSE
    NEW.step_count := OLD.step_count;
    NEW.goal_reached := OLD.goal_reached;
    NEW.user_id := OLD.user_id;
    NEW.date := OLD.date;
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_guard_user_steps_writes ON public.user_steps;
CREATE TRIGGER trg_guard_user_steps_writes BEFORE INSERT OR UPDATE ON public.user_steps
  FOR EACH ROW EXECUTE FUNCTION public.guard_user_steps_writes();

-- Water: today's log only, within what a person drinks in a day.
CREATE OR REPLACE FUNCTION public.guard_hydration_log_writes()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF NEW.date IS NULL OR NEW.date < CURRENT_DATE - 1 OR NEW.date > CURRENT_DATE + 1 THEN
    RAISE EXCEPTION 'Water can only be logged for today';
  END IF;
  NEW.glasses_drank := LEAST(GREATEST(COALESCE(NEW.glasses_drank, 0), 0), 20);
  IF TG_OP = 'UPDATE' THEN
    NEW.user_id := OLD.user_id;
    NEW.date := OLD.date;
    NEW.glasses_drank := LEAST(NEW.glasses_drank, OLD.glasses_drank + 1);
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_guard_hydration_log_writes ON public.user_hydration_log;
CREATE TRIGGER trg_guard_hydration_log_writes BEFORE INSERT OR UPDATE ON public.user_hydration_log
  FOR EACH ROW EXECUTE FUNCTION public.guard_hydration_log_writes();

-- Daily check-in: dated by the server, for today only.
CREATE OR REPLACE FUNCTION public.guard_daily_checkin_writes()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF NEW.date IS NULL OR NEW.date < CURRENT_DATE - 1 OR NEW.date > CURRENT_DATE + 1 THEN
    RAISE EXCEPTION 'A check-in can only be saved for today';
  END IF;
  NEW.created_at := now();
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_guard_daily_checkin_writes ON public.user_daily_checkins;
CREATE TRIGGER trg_guard_daily_checkin_writes BEFORE INSERT ON public.user_daily_checkins
  FOR EACH ROW EXECUTE FUNCTION public.guard_daily_checkin_writes();

-- Medication: a dose is marked taken around its scheduled time; the server stamps when.
CREATE OR REPLACE FUNCTION public.guard_medication_dose_writes()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.scheduled_at IS DISTINCT FROM OLD.scheduled_at THEN
      RAISE EXCEPTION 'A dose keeps its scheduled time';
    END IF;
  END IF;
  IF NEW.status = 'taken' THEN
    IF TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'taken' THEN
      IF NEW.scheduled_at IS NULL OR NEW.scheduled_at > now() + interval '2 hours'
         OR NEW.scheduled_at < now() - interval '2 days' THEN
        RAISE EXCEPTION 'A dose can be marked as taken around its scheduled time';
      END IF;
      NEW.taken_at := now();
    ELSE
      NEW.taken_at := OLD.taken_at;
    END IF;
  ELSE
    NEW.taken_at := NULL;
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_guard_medication_dose_writes ON public.medication_doses;
CREATE TRIGGER trg_guard_medication_dose_writes BEFORE INSERT OR UPDATE ON public.medication_doses
  FOR EACH ROW EXECUTE FUNCTION public.guard_medication_dose_writes();

-- Meditation: a sitting ends when it is saved, cannot overlap an earlier one, and cannot be edited.
CREATE OR REPLACE FUNCTION public.guard_meditation_points()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE _sat interval;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF TG_OP = 'UPDATE' THEN
      RAISE EXCEPTION 'A saved session cannot be changed';
    END IF;
    _sat := LEAST(GREATEST(COALESCE(NEW.ended_at, now()) - COALESCE(NEW.started_at, now()), interval '0'), interval '3 hours');
    NEW.ended_at := now();
    NEW.started_at := now() - _sat;
    NEW.created_at := now();
    IF EXISTS (SELECT 1 FROM public.meditation_sessions m
                WHERE m.user_id = NEW.user_id
                  AND COALESCE(m.ended_at, m.created_at) > NEW.started_at + interval '60 seconds') THEN
      RAISE EXCEPTION 'This session overlaps one you already saved';
    END IF;
    NEW.actual_minutes := LEAST(GREATEST(COALESCE(NEW.actual_minutes, 0), 0),
                                ceil(extract(epoch FROM _sat) / 60.0)::int);
  END IF;
  -- The caller cannot claim an arbitrary point value: it is bounded by the minutes actually sat.
  NEW.points_change := GREATEST(
    LEAST(COALESCE(NEW.points_change, 0), COALESCE(NEW.actual_minutes, 0) + 20),
    -10
  );
  RETURN NEW;
END $fn$;
DROP POLICY IF EXISTS meditation_sessions_update ON public.meditation_sessions;

-- Banner artwork: people read it through the app's link service; an administrator
-- reads directly only what they uploaded themselves.
DROP POLICY IF EXISTS promo_artwork_read ON storage.objects;
CREATE POLICY promo_artwork_read ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'promo-banners'
         AND (storage.foldername(name))[1] = ((SELECT auth.uid()))::text
         AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::app_role)));
