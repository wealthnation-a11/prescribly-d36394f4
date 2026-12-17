REVOKE ALL ON public.welcome_emails FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.queue_welcome_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email IS NULL OR btrim(NEW.email) = '' THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.welcome_emails (user_id, email, first_name)
  VALUES (NEW.user_id, lower(btrim(NEW.email)), COALESCE(btrim(NEW.first_name), ''))
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.queue_welcome_email() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_due_welcome_emails(p_delay_minutes integer, p_limit integer DEFAULT 20)
RETURNS TABLE(user_id uuid, email text, first_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.welcome_emails w WHERE w.sent_at < now() - interval '30 days';
  RETURN QUERY
  WITH due AS (
    SELECT w.user_id AS uid
    FROM public.welcome_emails w
    JOIN auth.users u ON u.id = w.user_id
    WHERE w.sent_at IS NULL
      AND w.attempts < 5
      AND (w.claimed_at IS NULL OR w.claimed_at < now() - interval '15 minutes')
      AND u.email_confirmed_at IS NOT NULL
      AND greatest(w.queued_at, u.email_confirmed_at) + make_interval(mins => greatest(p_delay_minutes, 0)) <= now()
    ORDER BY w.queued_at
    LIMIT greatest(1, least(p_limit, 50))
    FOR UPDATE OF w SKIP LOCKED
  ), upd AS (
    UPDATE public.welcome_emails s
    SET claimed_at = now(), attempts = s.attempts + 1
    FROM due d
    WHERE s.user_id = d.uid
    RETURNING s.user_id AS uid, s.email AS mail, s.first_name AS fname
  )
  SELECT upd.uid, upd.mail, upd.fname FROM upd;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_due_welcome_emails(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_due_welcome_emails(integer, integer) TO service_role;