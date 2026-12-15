CREATE TABLE public.laboratories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL UNIQUE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  contact_person text,
  email text,
  phone text,
  address text,
  city text,
  state text,
  registration_number text,
  tests_offered text CHECK (tests_offered IS NULL OR char_length(tests_offered) <= 1000),
  opening_hours text CHECK (opening_hours IS NULL OR char_length(opening_hours) <= 200),
  home_collection boolean NOT NULL DEFAULT false,
  description text CHECK (description IS NULL OR char_length(description) <= 500),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','suspended','rejected')),
  is_active boolean NOT NULL DEFAULT false,
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX laboratories_status_idx ON public.laboratories (status, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.laboratories TO authenticated;
GRANT ALL ON public.laboratories TO service_role;

ALTER TABLE public.laboratories ENABLE ROW LEVEL SECURITY;

CREATE POLICY lab_owner_insert ON public.laboratories FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = (SELECT auth.uid()));
CREATE POLICY lab_read ON public.laboratories FOR SELECT TO authenticated
  USING (owner_user_id = (SELECT auth.uid())
         OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
         OR (status = 'approved' AND is_active));
CREATE POLICY lab_owner_update ON public.laboratories FOR UPDATE TO authenticated
  USING (owner_user_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (owner_user_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.guard_laboratory_approval()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending'; NEW.is_active := false; NEW.admin_notes := NULL;
  ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes
     OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN
    RAISE EXCEPTION 'Laboratory approval is managed by the platform';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_laboratory_approval() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_guard_laboratory_approval BEFORE INSERT OR UPDATE ON public.laboratories
  FOR EACH ROW EXECUTE FUNCTION public.guard_laboratory_approval();
CREATE TRIGGER trg_laboratories_updated BEFORE UPDATE ON public.laboratories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();