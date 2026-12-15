-- ============ 1. Doctor ratings come only from reviews ============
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
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.refresh_doctor_rating()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _doc uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN _doc := OLD.doctor_id; ELSE _doc := NEW.doctor_id; END IF;
  UPDATE public.doctors d
     SET rating = COALESCE((SELECT round(avg(r.rating)::numeric, 1) FROM public.doctor_reviews r WHERE r.doctor_id = _doc), 0),
         total_reviews = (SELECT count(*)::int FROM public.doctor_reviews r WHERE r.doctor_id = _doc)
   WHERE d.user_id = _doc;
  IF TG_OP = 'UPDATE' AND OLD.doctor_id IS DISTINCT FROM NEW.doctor_id THEN
    UPDATE public.doctors d
       SET rating = COALESCE((SELECT round(avg(r.rating)::numeric, 1) FROM public.doctor_reviews r WHERE r.doctor_id = OLD.doctor_id), 0),
           total_reviews = (SELECT count(*)::int FROM public.doctor_reviews r WHERE r.doctor_id = OLD.doctor_id)
     WHERE d.user_id = OLD.doctor_id;
  END IF;
  RETURN NULL;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.refresh_doctor_rating() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_refresh_doctor_rating ON public.doctor_reviews;
CREATE TRIGGER trg_refresh_doctor_rating
AFTER INSERT OR UPDATE OR DELETE ON public.doctor_reviews
FOR EACH ROW EXECUTE FUNCTION public.refresh_doctor_rating();

DROP POLICY IF EXISTS dr_ins ON public.doctor_reviews;
CREATE POLICY dr_ins ON public.doctor_reviews FOR INSERT TO authenticated
WITH CHECK (
  (select auth.uid()) = patient_id
  AND rating BETWEEN 1 AND 5
  AND public.is_approved_doctor(doctor_id)
  AND public.shares_care_relationship(patient_id, doctor_id)
);

-- ============ 2. Consultations: participants and fee are fixed once paid ============
CREATE OR REPLACE FUNCTION public.guard_consultation_status()
 RETURNS trigger
 LANGUAGE plpgsql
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
END;
$function$;

CREATE OR REPLACE FUNCTION public.record_doctor_earning()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status = 'completed' AND NEW.doctor_id IS NOT NULL
     AND NEW.doctor_id <> NEW.patient_id
     AND public.is_approved_doctor(NEW.doctor_id)
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'completed') THEN
    INSERT INTO public.doctor_earnings (doctor_id, patient_id, session_id, patient_payment, doctor_earnings, admin_fee, earned_at)
    VALUES (NEW.doctor_id, NEW.patient_id, NEW.id, COALESCE(NEW.fee, 0), 1500, COALESCE(NEW.fee, 0) - 1500, COALESCE(NEW.ended_at, now()))
    ON CONFLICT (session_id) DO NOTHING;
  END IF;
  RETURN NEW;
END $function$;

-- ============ 3. Appointments only with approved doctors ============
DROP POLICY IF EXISTS apt_ins ON public.appointments;
CREATE POLICY apt_ins ON public.appointments FOR INSERT TO authenticated
WITH CHECK ((select auth.uid()) = patient_id AND doctor_id <> patient_id AND public.is_approved_doctor(doctor_id));

DROP POLICY IF EXISTS apt_upd_patient ON public.appointments;
CREATE POLICY apt_upd_patient ON public.appointments FOR UPDATE TO authenticated
USING ((select auth.uid()) = patient_id)
WITH CHECK ((select auth.uid()) = patient_id AND doctor_id <> patient_id AND public.is_approved_doctor(doctor_id));

DROP POLICY IF EXISTS apt_upd_doctor ON public.appointments;
CREATE POLICY apt_upd_doctor ON public.appointments FOR UPDATE TO authenticated
USING ((select auth.uid()) = doctor_id)
WITH CHECK ((select auth.uid()) = doctor_id AND doctor_id <> patient_id);

-- ============ 4. Pharmacy cannot change an order's total, items or owner ============
CREATE OR REPLACE FUNCTION public.guard_pharmacy_order_customer_writes()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _item jsonb; _items jsonb := '[]'::jsonb; _total numeric := 0; _price numeric; _name text;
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

-- ============ 5. Delivery companies only move their delivery forward ============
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
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_guard_delivery_order_writes ON public.delivery_orders;
CREATE TRIGGER trg_guard_delivery_order_writes
BEFORE UPDATE ON public.delivery_orders
FOR EACH ROW EXECUTE FUNCTION public.guard_delivery_order_writes();

-- ============ 6. Appointment calls: signals are checked and sent by the backend ============
CREATE OR REPLACE FUNCTION public.can_listen_appointment_call(_topic text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND _topic ~ '^call:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
     AND EXISTS (
       SELECT 1 FROM public.appointments a
        WHERE a.id = substr(_topic, 6)::uuid
          AND auth.uid() IN (a.patient_id, a.doctor_id))
$function$;
REVOKE EXECUTE ON FUNCTION public.can_listen_appointment_call(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_listen_appointment_call(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.send_call_signal(_appointment_id uuid, _event text, _payload jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _a public.appointments;
  _ok boolean := false;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  IF _event NOT IN ('offer', 'answer', 'ice-candidate', 'call-ended', 'ready-to-receive') THEN
    RAISE EXCEPTION 'unknown call signal';
  END IF;
  IF _payload IS NULL OR jsonb_typeof(_payload) <> 'object' OR pg_column_size(_payload) > 65536 THEN
    RAISE EXCEPTION 'invalid call signal';
  END IF;

  SELECT * INTO _a FROM public.appointments WHERE id = _appointment_id;
  IF _a.id IS NULL THEN RAISE EXCEPTION 'forbidden'; END IF;

  IF _uid = _a.doctor_id THEN
    _ok := public.is_approved_doctor(_uid);
  ELSIF _uid = _a.patient_id THEN
    _ok := public.has_role(_uid, 'admin')
      OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = _uid AND p.is_legacy)
      OR EXISTS (SELECT 1 FROM public.consultation_payments cp
                  WHERE cp.appointment_id = _a.id AND cp.patient_id = _uid AND cp.status = 'completed');
    IF NOT _ok THEN RAISE EXCEPTION 'Payment is required before calling the doctor'; END IF;
  END IF;
  IF NOT _ok THEN RAISE EXCEPTION 'forbidden'; END IF;

  PERFORM realtime.send(
    _payload || jsonb_build_object('senderId', _uid),
    _event,
    'call:' || _a.id::text,
    true);
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.send_call_signal(uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_call_signal(uuid, text, jsonb) TO authenticated;

DROP POLICY IF EXISTS appointment_call_listen ON realtime.messages;
CREATE POLICY appointment_call_listen ON realtime.messages FOR SELECT TO authenticated
USING (realtime.topic() LIKE 'call:%' AND public.can_listen_appointment_call(realtime.topic()));