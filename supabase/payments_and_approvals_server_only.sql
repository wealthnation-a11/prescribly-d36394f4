-- Waiting to be applied: the database was paused when this was written.
-- Apply unchanged with the migration tool (source_path) once the database is awake.

-- 1) Consultation payments are written only by the payment confirmation step (service credential) or an admin.
DO $do$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'consultation_payments'
      AND cmd IN ('INSERT', 'UPDATE', 'DELETE')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.consultation_payments', p.policyname);
  END LOOP;
END $do$;

CREATE OR REPLACE FUNCTION public.guard_consultation_payment_writes()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  RAISE EXCEPTION 'Payments are recorded by the payment confirmation step only';
END $fn$;
REVOKE EXECUTE ON FUNCTION public.guard_consultation_payment_writes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_consultation_payment_writes ON public.consultation_payments;
CREATE TRIGGER trg_guard_consultation_payment_writes
  BEFORE INSERT OR UPDATE OR DELETE ON public.consultation_payments
  FOR EACH ROW EXECUTE FUNCTION public.guard_consultation_payment_writes();

-- 2) Medication approvals: patients may only file a request that awaits review; the decision belongs to an approved doctor.
DO $do$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'pending_drug_approvals' AND cmd = 'INSERT'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.pending_drug_approvals', p.policyname);
  END LOOP;
END $do$;

CREATE POLICY pda_insert ON public.pending_drug_approvals
  FOR INSERT TO authenticated
  WITH CHECK (
    (
      (SELECT auth.uid()) = patient_id
      AND status = 'pending'
      AND doctor_id IS NULL
      AND approved_drugs IS NULL
      AND doctor_notes IS NULL
    )
    OR (
      (SELECT auth.uid()) = doctor_id
      AND doctor_id <> patient_id
      AND (SELECT public.is_approved_doctor((SELECT auth.uid())))
    )
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  );

CREATE OR REPLACE FUNCTION public.guard_drug_approval_decision()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_reviewer boolean;
BEGIN
  IF v_uid IS NULL OR public.has_role(v_uid, 'admin') THEN RETURN NEW; END IF;
  v_reviewer := v_uid IS DISTINCT FROM NEW.patient_id AND public.is_approved_doctor(v_uid);

  IF TG_OP = 'INSERT' THEN
    IF NOT v_reviewer AND (NEW.status IS DISTINCT FROM 'pending'
        OR NEW.doctor_id IS NOT NULL OR NEW.approved_drugs IS NOT NULL OR NEW.doctor_notes IS NOT NULL) THEN
      RAISE EXCEPTION 'Only an approved doctor can review a medication request';
    END IF;
    RETURN NEW;
  END IF;

  IF NOT v_reviewer AND (NEW.status IS DISTINCT FROM OLD.status
      OR NEW.approved_drugs IS DISTINCT FROM OLD.approved_drugs
      OR NEW.doctor_notes IS DISTINCT FROM OLD.doctor_notes
      OR NEW.doctor_id IS DISTINCT FROM OLD.doctor_id) THEN
    RAISE EXCEPTION 'Only an approved doctor can review a medication request';
  END IF;
  RETURN NEW;
END $fn$;
REVOKE EXECUTE ON FUNCTION public.guard_drug_approval_decision() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_drug_approval_decision ON public.pending_drug_approvals;
CREATE TRIGGER trg_guard_drug_approval_decision
  BEFORE INSERT OR UPDATE ON public.pending_drug_approvals
  FOR EACH ROW EXECUTE FUNCTION public.guard_drug_approval_decision();
