-- 1. Consultation chat and call signals need a paid, unfinished session ------------
DROP POLICY IF EXISTS cm_participant_insert ON public.consultation_messages;
CREATE POLICY cm_participant_insert ON public.consultation_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.consultation_sessions s
       WHERE s.id = consultation_messages.session_id
         AND (s.patient_id = auth.uid() OR s.doctor_id = auth.uid())
         AND s.status IN ('paid', 'waiting', 'active', 'scheduled')
    )
  );

DROP POLICY IF EXISTS sig_participant_insert ON public.consultation_call_signals;
CREATE POLICY sig_participant_insert ON public.consultation_call_signals
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.consultation_sessions s
       WHERE s.id = consultation_call_signals.session_id
         AND (s.patient_id = auth.uid() OR s.doctor_id = auth.uid())
         AND s.status IN ('paid', 'waiting', 'active', 'scheduled')
    )
  );

-- 2. A doctor only closes (and earns from) a consultation the patient joined --------
ALTER TABLE public.consultation_sessions ADD COLUMN IF NOT EXISTS patient_joined_at timestamptz;

UPDATE public.consultation_sessions s
   SET patient_joined_at = COALESCE(
         (SELECT min(m.created_at) FROM public.consultation_messages m
           WHERE m.session_id = s.id AND m.sender_id = s.patient_id),
         CASE WHEN s.status = 'completed' THEN COALESCE(s.ended_at, s.updated_at) END)
 WHERE s.patient_joined_at IS NULL;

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

CREATE OR REPLACE FUNCTION public.stamp_patient_joined()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.consultation_sessions s
     SET patient_joined_at = now()
   WHERE s.id = NEW.session_id
     AND s.patient_id = NEW.sender_id
     AND s.patient_joined_at IS NULL
     AND s.status IN ('paid', 'waiting', 'active', 'scheduled');
  RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION public.stamp_patient_joined() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_stamp_patient_joined_msg ON public.consultation_messages;
CREATE TRIGGER trg_stamp_patient_joined_msg AFTER INSERT ON public.consultation_messages
  FOR EACH ROW EXECUTE FUNCTION public.stamp_patient_joined();
DROP TRIGGER IF EXISTS trg_stamp_patient_joined_sig ON public.consultation_call_signals;
CREATE TRIGGER trg_stamp_patient_joined_sig AFTER INSERT ON public.consultation_call_signals
  FOR EACH ROW EXECUTE FUNCTION public.stamp_patient_joined();

-- 3. Deliveries are completed with the customer's code ------------------------------
CREATE TABLE IF NOT EXISTS public.delivery_codes (
  delivery_id uuid PRIMARY KEY REFERENCES public.delivery_orders(id) ON DELETE CASCADE,
  order_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  code text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS delivery_codes_order_id_idx ON public.delivery_codes (order_id);
CREATE INDEX IF NOT EXISTS delivery_codes_patient_id_idx ON public.delivery_codes (patient_id);
GRANT SELECT ON public.delivery_codes TO authenticated;
GRANT ALL ON public.delivery_codes TO service_role;
ALTER TABLE public.delivery_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY delivery_codes_patient_read ON public.delivery_codes
  FOR SELECT TO authenticated
  USING (patient_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'));

CREATE OR REPLACE FUNCTION public.issue_delivery_code()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.delivery_codes (delivery_id, order_id, patient_id, code)
  VALUES (NEW.id, NEW.order_id, NEW.patient_id,
          lpad((abs(hashtext(gen_random_uuid()::text)) % 1000000)::text, 6, '0'))
  ON CONFLICT (delivery_id) DO NOTHING;
  RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION public.issue_delivery_code() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_issue_delivery_code ON public.delivery_orders;
CREATE TRIGGER trg_issue_delivery_code AFTER INSERT ON public.delivery_orders
  FOR EACH ROW EXECUTE FUNCTION public.issue_delivery_code();

INSERT INTO public.delivery_codes (delivery_id, order_id, patient_id, code)
SELECT d.id, d.order_id, d.patient_id,
       lpad((abs(hashtext(gen_random_uuid()::text)) % 1000000)::text, 6, '0')
  FROM public.delivery_orders d
 WHERE d.status <> 'delivered' AND d.patient_id IS NOT NULL AND d.order_id IS NOT NULL
ON CONFLICT (delivery_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.guard_delivery_order_writes()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  _stages text[] := ARRAY['assigned','accepted','picked_up','in_transit','delivered'];
  _old int; _new int;
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF NEW.order_id IS DISTINCT FROM OLD.order_id OR NEW.pharmacy_id IS DISTINCT FROM OLD.pharmacy_id
     OR NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN
    RAISE EXCEPTION 'A delivery cannot be moved to another order';
  END IF;

  -- The pharmacy that arranged the delivery sets the company and the fee.
  IF public.is_pharmacy_owner(OLD.pharmacy_id) THEN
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
    -- The last step needs the code the customer hands over (see confirm_delivery).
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

CREATE OR REPLACE FUNCTION public.confirm_delivery(_delivery_id uuid, _code text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _d public.delivery_orders; _c public.delivery_codes;
BEGIN
  IF auth.uid() IS NULL THEN RETURN 'not_allowed'; END IF;
  SELECT * INTO _d FROM public.delivery_orders WHERE id = _delivery_id FOR UPDATE;
  IF NOT FOUND OR _d.logistics_company_id IS NULL
     OR _d.logistics_company_id IS DISTINCT FROM public.my_logistics_company_id() THEN
    RETURN 'not_allowed';
  END IF;
  IF _d.status <> 'in_transit' THEN RETURN 'not_in_transit'; END IF;

  SELECT * INTO _c FROM public.delivery_codes WHERE delivery_id = _delivery_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'no_code'; END IF;
  IF _c.attempts >= 5 THEN RETURN 'locked'; END IF;

  IF _c.code IS DISTINCT FROM btrim(coalesce(_code, '')) THEN
    UPDATE public.delivery_codes SET attempts = attempts + 1 WHERE delivery_id = _delivery_id;
    RETURN CASE WHEN _c.attempts + 1 >= 5 THEN 'locked' ELSE 'wrong_code' END;
  END IF;

  PERFORM set_config('app.delivery_confirmed', _delivery_id::text, true);
  UPDATE public.delivery_orders SET status = 'delivered' WHERE id = _delivery_id;
  PERFORM set_config('app.delivery_confirmed', '', true);
  RETURN 'delivered';
END $function$;
REVOKE ALL ON FUNCTION public.confirm_delivery(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_delivery(uuid, text) TO authenticated;

-- 4. Partner invitations link only to accounts whose email was confirmed by code -----
CREATE OR REPLACE FUNCTION public.link_partner_access()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _uid uuid;
BEGIN
  NEW.partner_user_id := NULL;
  SELECT u.id INTO _uid FROM auth.users u
   WHERE lower(u.email) = lower(NEW.partner_email)
     AND coalesce(u.raw_app_meta_data->>'email_code_verified', '') = 'true'
   LIMIT 1;
  IF _uid IS NOT NULL THEN
    NEW.partner_user_id := _uid;
    UPDATE public.profiles SET womens_health_access = true WHERE user_id = _uid;
  END IF;
  RETURN NEW;
END; $function$;

-- 5. An admin cannot review their own payout request -------------------------------
DROP POLICY IF EXISTS amb_payout_admin_update ON public.ambassador_payout_requests;
CREATE POLICY amb_payout_admin_update ON public.ambassador_payout_requests
  FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')) AND user_id <> (SELECT auth.uid()))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')) AND user_id <> (SELECT auth.uid()));