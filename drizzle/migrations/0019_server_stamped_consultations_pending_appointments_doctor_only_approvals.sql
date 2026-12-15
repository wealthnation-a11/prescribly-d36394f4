-- Wellness points: check-ins need a finished sitting; step rewards are bounded.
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


-- Appointments: a booking always starts unapproved and unpaid; only the doctor or the platform team moves it on.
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
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF auth.uid() = OLD.doctor_id AND public.is_approved_doctor(auth.uid()) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Only the doctor or the platform team can change an appointment status';
  END IF;
  RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS trg_guard_appointment_status ON public.appointments;
CREATE TRIGGER trg_guard_appointment_status
  BEFORE INSERT OR UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.guard_appointment_status();

-- Medication approvals: only an approved doctor may record a decision, and never on their own request.
DROP POLICY IF EXISTS pda_doctor ON public.pending_drug_approvals;
CREATE POLICY pda_doctor_select ON public.pending_drug_approvals
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = doctor_id AND public.is_approved_doctor((SELECT auth.uid())));
CREATE POLICY pda_doctor_insert ON public.pending_drug_approvals
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = doctor_id AND doctor_id <> patient_id
              AND public.is_approved_doctor((SELECT auth.uid())));
CREATE POLICY pda_doctor_update ON public.pending_drug_approvals
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = doctor_id AND public.is_approved_doctor((SELECT auth.uid())))
  WITH CHECK ((SELECT auth.uid()) = doctor_id AND doctor_id <> patient_id
              AND public.is_approved_doctor((SELECT auth.uid())));
CREATE POLICY pda_doctor_delete ON public.pending_drug_approvals
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = doctor_id AND public.is_approved_doctor((SELECT auth.uid())));

-- Consultations: start and end times are recorded by the server, never taken from the caller.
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
    NEW.ended_at := now();
  ELSE
    NEW.ended_at := OLD.ended_at;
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
