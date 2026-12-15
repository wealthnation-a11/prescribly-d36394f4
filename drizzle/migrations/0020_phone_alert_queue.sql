CREATE TABLE public.scheduled_push (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  tag text NOT NULL CHECK (char_length(tag) BETWEEN 1 AND 200),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 300),
  url text CHECK (url IS NULL OR (char_length(url) <= 300 AND url LIKE '/%')),
  fire_at timestamptz NOT NULL,
  repeat_daily boolean NOT NULL DEFAULT false,
  repeat_until timestamptz,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT scheduled_push_user_tag_key UNIQUE (user_id, tag)
);
CREATE INDEX scheduled_push_due_idx ON public.scheduled_push (fire_at) WHERE sent_at IS NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.scheduled_push TO authenticated;
GRANT ALL ON public.scheduled_push TO service_role;
ALTER TABLE public.scheduled_push ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sp_sel_own" ON public.scheduled_push FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "sp_ins_own" ON public.scheduled_push FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "sp_upd_own" ON public.scheduled_push FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "sp_del_own" ON public.scheduled_push FOR DELETE TO authenticated USING (user_id = auth.uid());

-- A person may keep at most 300 reminders waiting.
CREATE OR REPLACE FUNCTION public.guard_scheduled_push_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.user_id IS NOT NULL AND auth.uid() IS NOT NULL THEN
    IF (SELECT count(*) FROM public.scheduled_push WHERE user_id = NEW.user_id AND sent_at IS NULL) >= 300 THEN
      RAISE EXCEPTION 'Too many reminders waiting';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_scheduled_push_limit BEFORE INSERT ON public.scheduled_push
FOR EACH ROW EXECUTE FUNCTION public.guard_scheduled_push_limit();

-- In-app notifications also go to the phone.
CREATE OR REPLACE FUNCTION public.queue_push_for_notification()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_url text;
BEGIN
  IF NEW.type IS NOT DISTINCT FROM 'consultation_waiting' THEN RETURN NEW; END IF;
  BEGIN
    v_url := NEW.metadata->>'url';
    IF v_url IS NULL OR v_url NOT LIKE '/%' OR char_length(v_url) > 300 THEN v_url := '/'; END IF;
    INSERT INTO public.scheduled_push (user_id, tag, title, body, url, fire_at)
    VALUES (NEW.user_id, 'n:' || NEW.id::text,
            left(coalesce(nullif(NEW.title, ''), 'PrescriblyCare'), 120),
            left(coalesce(NEW.message, ''), 300), v_url, now())
    ON CONFLICT (user_id, tag) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RETURN NEW;
END $$;
CREATE TRIGGER queue_push_for_notification AFTER INSERT ON public.notifications
FOR EACH ROW EXECUTE FUNCTION public.queue_push_for_notification();

-- Admin broadcasts go to every registered phone.
CREATE OR REPLACE FUNCTION public.queue_push_for_broadcast()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT NEW.active THEN RETURN NEW; END IF;
  BEGIN
    INSERT INTO public.scheduled_push (user_id, tag, title, body, url, fire_at)
    VALUES (NULL, 'b:' || NEW.id::text, left(NEW.title, 120), left(NEW.message, 300), '/',
            greatest(NEW.starts_at, now()));
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RETURN NEW;
END $$;
CREATE TRIGGER queue_push_for_broadcast AFTER INSERT ON public.admin_broadcasts
FOR EACH ROW EXECUTE FUNCTION public.queue_push_for_broadcast();

-- Appointment reminder, 30 minutes before the start, for patient and doctor.
CREATE OR REPLACE FUNCTION public.queue_push_for_appointment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_start timestamptz; v_hhmm text; v_tag text := 'appt:' || NEW.id::text;
BEGIN
  BEGIN
    DELETE FROM public.scheduled_push WHERE tag = v_tag AND sent_at IS NULL;
    IF NEW.status IN ('cancelled', 'canceled', 'rejected', 'declined', 'completed', 'no_show')
       OR NEW.scheduled_date IS NULL THEN
      RETURN NEW;
    END IF;
    v_hhmm := substring(coalesce(NEW.scheduled_time, '') from '^\d{1,2}:\d{2}');
    IF v_hhmm IS NULL THEN RETURN NEW; END IF;
    v_start := (NEW.scheduled_date::text || ' ' || v_hhmm)::timestamp AT TIME ZONE 'Africa/Lagos';
    IF v_start - interval '30 minutes' <= now() THEN RETURN NEW; END IF;
    INSERT INTO public.scheduled_push (user_id, tag, title, body, url, fire_at)
    SELECT u, v_tag, 'Consultation in 30 minutes',
           'Your scheduled consultation starts at ' || v_hhmm || '. Open PrescriblyCare to get ready.',
           '/', v_start - interval '30 minutes'
    FROM (SELECT DISTINCT unnest(ARRAY[NEW.patient_id, NEW.doctor_id]) AS u) t
    WHERE u IS NOT NULL
    ON CONFLICT (user_id, tag) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RETURN NEW;
END $$;
CREATE TRIGGER queue_push_for_appointment
AFTER INSERT OR UPDATE OF status, scheduled_date, scheduled_time ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.queue_push_for_appointment();

-- The sender takes the alerts that are due and marks them in one step.
CREATE OR REPLACE FUNCTION public.claim_due_pushes(p_limit integer DEFAULT 200)
RETURNS TABLE (id uuid, user_id uuid, tag text, title text, body text, url text, stale boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_now timestamptz := now() + interval '20 seconds';
BEGIN
  DELETE FROM public.scheduled_push sp WHERE sp.sent_at < now() - interval '2 days';
  RETURN QUERY
  WITH due AS (
    SELECT sp.id, sp.fire_at AS old_fire,
           sp.fire_at + (floor(extract(epoch FROM (v_now - sp.fire_at)) / 86400) + 1) * interval '1 day' AS next_at
    FROM public.scheduled_push sp
    WHERE sp.sent_at IS NULL AND sp.fire_at <= v_now
    ORDER BY sp.fire_at
    LIMIT greatest(1, least(p_limit, 500))
    FOR UPDATE SKIP LOCKED
  ), upd AS (
    UPDATE public.scheduled_push s SET
      fire_at = CASE WHEN s.repeat_daily AND (s.repeat_until IS NULL OR d.next_at <= s.repeat_until) THEN d.next_at ELSE s.fire_at END,
      sent_at = CASE WHEN s.repeat_daily AND (s.repeat_until IS NULL OR d.next_at <= s.repeat_until) THEN NULL ELSE now() END
    FROM due d WHERE s.id = d.id
    RETURNING s.id, s.user_id, s.tag, s.title, s.body, s.url, (d.old_fire < now() - interval '90 minutes') AS stale
  )
  SELECT upd.id, upd.user_id, upd.tag, upd.title, upd.body, upd.url, upd.stale FROM upd;
END $$;
REVOKE ALL ON FUNCTION public.claim_due_pushes(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_due_pushes(integer) TO service_role;

-- One phone belongs to one account at a time.
CREATE INDEX IF NOT EXISTS push_subscriptions_user_id_idx ON public.push_subscriptions (user_id);
CREATE INDEX IF NOT EXISTS push_subscriptions_endpoint_idx ON public.push_subscriptions (endpoint);

CREATE OR REPLACE FUNCTION public.register_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  IF p_endpoint IS NULL OR p_endpoint !~ '^https://' OR char_length(p_endpoint) > 1000
     OR p_p256dh IS NULL OR char_length(p_p256dh) > 300
     OR p_auth IS NULL OR char_length(p_auth) > 100 THEN
    RAISE EXCEPTION 'Invalid device registration';
  END IF;
  DELETE FROM public.push_subscriptions WHERE endpoint = p_endpoint;
  INSERT INTO public.push_subscriptions (user_id, endpoint, p256dh, auth)
  VALUES (auth.uid(), p_endpoint, p_p256dh, p_auth);
END $$;
REVOKE ALL ON FUNCTION public.register_push_subscription(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_push_subscription(text, text, text) TO authenticated;