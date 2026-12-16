CREATE TABLE public.welcome_emails (
  user_id uuid PRIMARY KEY,
  email text NOT NULL,
  first_name text NOT NULL DEFAULT '',
  queued_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamptz
);

GRANT ALL ON public.welcome_emails TO service_role;
ALTER TABLE public.welcome_emails ENABLE ROW LEVEL SECURITY;

CREATE INDEX welcome_emails_pending_idx ON public.welcome_emails (queued_at) WHERE sent_at IS NULL;

-- Every new account joins the welcome list. A problem here must never block sign-up.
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
  BEGIN
    INSERT INTO public.welcome_emails (user_id, email, first_name)
    VALUES (NEW.user_id, lower(btrim(NEW.email)), COALESCE(btrim(NEW.first_name), ''))
    ON CONFLICT (user_id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.queue_welcome_email() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_queue_welcome_email
AFTER INSERT ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.queue_welcome_email();

-- Hands out the welcome emails that are due: the address is verified and the delay has passed.
CREATE OR REPLACE FUNCTION public.claim_due_welcome_emails(p_delay_minutes integer, p_limit integer DEFAULT 20)
RETURNS TABLE(user_id uuid, email text, first_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.welcome_emails w
  WHERE w.sent_at < now() - interval '30 days'
     OR (w.sent_at IS NULL AND w.queued_at < now() - interval '7 days');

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