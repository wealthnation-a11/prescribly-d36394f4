-- ============ 1. Only an approved doctor may write a prescription ============
CREATE OR REPLACE FUNCTION public.guard_prescription_author()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  IF NEW.doctor_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'A prescription must be signed by the doctor who writes it';
  END IF;
  IF NOT public.is_approved_doctor(auth.uid()) THEN
    RAISE EXCEPTION 'Only an approved doctor may write a prescription';
  END IF;
  RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS trg_guard_prescription_author ON public.prescriptions;
CREATE TRIGGER trg_guard_prescription_author BEFORE INSERT OR UPDATE ON public.prescriptions
  FOR EACH ROW EXECUTE FUNCTION public.guard_prescription_author();

DROP TRIGGER IF EXISTS trg_guard_prescription_author_v2 ON public.prescriptions_v2;
CREATE TRIGGER trg_guard_prescription_author_v2 BEFORE INSERT OR UPDATE ON public.prescriptions_v2
  FOR EACH ROW EXECUTE FUNCTION public.guard_prescription_author();

DROP TRIGGER IF EXISTS trg_guard_patient_prescription_author ON public.patient_prescriptions;
CREATE TRIGGER trg_guard_patient_prescription_author BEFORE INSERT OR UPDATE ON public.patient_prescriptions
  FOR EACH ROW EXECUTE FUNCTION public.guard_prescription_author();

-- Tighten the matching access rules so they agree with the trigger.
DROP POLICY IF EXISTS rx_doctor ON public.prescriptions;
CREATE POLICY rx_doctor ON public.prescriptions FOR ALL TO authenticated
  USING (((select auth.uid()) = doctor_id) AND public.is_approved_doctor((select auth.uid())))
  WITH CHECK (((select auth.uid()) = doctor_id) AND public.is_approved_doctor((select auth.uid())));

DROP POLICY IF EXISTS rxv2_doctor ON public.prescriptions_v2;
CREATE POLICY rxv2_doctor ON public.prescriptions_v2 FOR ALL TO authenticated
  USING (((select auth.uid()) = doctor_id) AND public.is_approved_doctor((select auth.uid())))
  WITH CHECK (((select auth.uid()) = doctor_id) AND public.is_approved_doctor((select auth.uid())));

DROP POLICY IF EXISTS pp_doctor ON public.patient_prescriptions;
CREATE POLICY pp_doctor ON public.patient_prescriptions FOR ALL TO authenticated
  USING (((select auth.uid()) = doctor_id) AND public.is_approved_doctor((select auth.uid())))
  WITH CHECK (((select auth.uid()) = doctor_id) AND public.is_approved_doctor((select auth.uid())));

-- ============ 2. A patient cannot change their own appointment status ============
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
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF auth.uid() = OLD.doctor_id AND public.is_approved_doctor(auth.uid()) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Only the doctor or the platform team can change an appointment status';
  END IF;
  RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS trg_guard_appointment_status ON public.appointments;
CREATE TRIGGER trg_guard_appointment_status BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.guard_appointment_status();

-- ============ 3. A consultation is only complete once it has actually run ============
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

  -- A consultation that has started cannot be re-started or back-dated.
  IF OLD.started_at IS NOT NULL AND NEW.started_at IS DISTINCT FROM OLD.started_at THEN
    RAISE EXCEPTION 'A consultation cannot be re-started';
  END IF;

  -- Completion requires a session that really ran: it started earlier and now ends after that.
  IF NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed' THEN
    IF OLD.started_at IS NULL THEN
      RAISE EXCEPTION 'A consultation can only be completed after it has started';
    END IF;
    IF NEW.ended_at IS NULL OR NEW.ended_at <= OLD.started_at THEN
      RAISE EXCEPTION 'A consultation can only be completed once it has ended';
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

-- ============ 4. Only the platform team approves a herbal consultation ============
CREATE OR REPLACE FUNCTION public.guard_herbal_consultation_approval()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'approved' THEN
    RAISE EXCEPTION 'Only the platform team can approve a herbal consultation';
  END IF;
  RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS trg_guard_herbal_consultation_approval ON public.herbal_consultations;
CREATE TRIGGER trg_guard_herbal_consultation_approval BEFORE INSERT OR UPDATE ON public.herbal_consultations
  FOR EACH ROW EXECUTE FUNCTION public.guard_herbal_consultation_approval();
