DROP POLICY IF EXISTS bp_adm ON public.blog_posts;
DROP POLICY IF EXISTS bp_author ON public.blog_posts;
DROP POLICY IF EXISTS bp_pub_read ON public.blog_posts;

CREATE POLICY bp_anon_published_read
ON public.blog_posts
FOR SELECT
TO anon
USING (published IS TRUE);

CREATE POLICY bp_auth_published_or_own_draft_read
ON public.blog_posts
FOR SELECT
TO authenticated
USING (
  published IS TRUE
  OR author_id = (SELECT auth.uid())
  OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))
);

CREATE POLICY bp_auth_draft_insert_or_admin
ON public.blog_posts
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  OR (author_id = (SELECT auth.uid()) AND COALESCE(published, false) IS FALSE)
);

CREATE POLICY bp_auth_draft_update_or_admin
ON public.blog_posts
FOR UPDATE
TO authenticated
USING (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  OR (author_id = (SELECT auth.uid()) AND COALESCE(published, false) IS FALSE)
)
WITH CHECK (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  OR (author_id = (SELECT auth.uid()) AND COALESCE(published, false) IS FALSE)
);

CREATE POLICY bp_auth_draft_delete_or_admin
ON public.blog_posts
FOR DELETE
TO authenticated
USING (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  OR (author_id = (SELECT auth.uid()) AND COALESCE(published, false) IS FALSE)
);

CREATE OR REPLACE FUNCTION public.guard_consultation_queue_entry()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'waiting' AND auth.uid() IS NOT NULL THEN
    IF public.has_role(auth.uid(), 'admin') THEN
      RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
      RAISE EXCEPTION 'Payment is required before entering the consultation queue';
    ELSIF OLD.status IS DISTINCT FROM 'paid' THEN
      RAISE EXCEPTION 'Payment is required before entering the consultation queue';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_consultation_queue_entry ON public.consultation_sessions;
CREATE TRIGGER trg_guard_consultation_queue_entry
BEFORE INSERT OR UPDATE OF status ON public.consultation_sessions
FOR EACH ROW
EXECUTE FUNCTION public.guard_consultation_queue_entry();

CREATE OR REPLACE FUNCTION public.verify_registration_code(_code text)
RETURNS TABLE(
  id uuid,
  code text,
  patient_id uuid,
  facility_id uuid,
  appointment_id uuid,
  status text,
  created_at timestamp with time zone,
  verified_at timestamp with time zone,
  patient_first_name text,
  patient_last_name text,
  patient_email text,
  patient_phone text,
  patient_dob date,
  patient_gender text,
  patient_country text,
  facility_name text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _code IS NULL OR _code !~ '^[A-Za-z0-9]{6}$' THEN
    RETURN;
  END IF;

  IF auth.uid() IS NULL AND auth.role() <> 'service_role' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    rc.id,
    rc.code,
    rc.patient_id,
    rc.facility_id,
    rc.appointment_id,
    rc.status,
    rc.created_at,
    rc.verified_at,
    p.first_name,
    p.last_name,
    NULL::text,
    NULL::text,
    NULL::date,
    NULL::text,
    NULL::text,
    f.name
  FROM public.registration_codes rc
  JOIN public.facilities f ON f.id = rc.facility_id
  LEFT JOIN public.profiles p ON p.user_id = rc.patient_id
  WHERE rc.code = upper(_code)
    AND (
      auth.role() = 'service_role'
      OR (auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'))
      OR f.admin_user_id = auth.uid()
      OR EXISTS (
        SELECT 1
        FROM public.facility_staff fs
        WHERE fs.facility_id = f.id
          AND fs.user_id = auth.uid()
          AND COALESCE(fs.is_active, true)
      )
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_registration_code(_code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _found boolean := false;
BEGIN
  IF _code IS NULL OR _code !~ '^[A-Za-z0-9]{6}$' THEN
    RETURN false;
  END IF;

  IF auth.uid() IS NULL AND auth.role() <> 'service_role' THEN
    RETURN false;
  END IF;

  UPDATE public.registration_codes rc
  SET status = 'used', verified_at = now()
  FROM public.facilities f
  WHERE rc.facility_id = f.id
    AND rc.code = upper(_code)
    AND rc.status = 'pending'
    AND (
      auth.role() = 'service_role'
      OR (auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'))
      OR f.admin_user_id = auth.uid()
      OR EXISTS (
        SELECT 1
        FROM public.facility_staff fs
        WHERE fs.facility_id = f.id
          AND fs.user_id = auth.uid()
          AND COALESCE(fs.is_active, true)
      )
    )
  RETURNING true INTO _found;

  RETURN COALESCE(_found, false);
END;
$$;

REVOKE ALL ON FUNCTION public.verify_registration_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_registration_code(text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.confirm_registration_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_registration_code(text) TO authenticated, service_role;