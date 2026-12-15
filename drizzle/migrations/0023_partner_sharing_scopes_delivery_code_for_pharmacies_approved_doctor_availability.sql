-- 1. Partner sharing honours the per-area switches
CREATE OR REPLACE FUNCTION public.can_view_women_data(_owner uuid, _scope text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    _owner = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.women_partner_access wpa
      WHERE wpa.owner_id = _owner
        AND wpa.status = 'active'
        AND wpa.partner_user_id = auth.uid()
        AND CASE _scope
              WHEN 'cycle' THEN wpa.can_view_cycle
              WHEN 'symptoms' THEN wpa.can_view_symptoms
              WHEN 'pregnancy' THEN wpa.can_view_pregnancy
              WHEN 'any' THEN (wpa.can_view_cycle OR wpa.can_view_symptoms OR wpa.can_view_pregnancy)
              ELSE false
            END IS TRUE
    )
  )
$$;
REVOKE ALL ON FUNCTION public.can_view_women_data(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_women_data(uuid, text) TO authenticated, service_role;

-- The one-argument form now means "at least one area is shared".
CREATE OR REPLACE FUNCTION public.can_view_women_data(_owner uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$ SELECT public.can_view_women_data(_owner, 'any') $$;

DROP POLICY IF EXISTS "Partners can view cycle records" ON public.cycle_records;
CREATE POLICY "Partners can view cycle records" ON public.cycle_records
  FOR SELECT TO authenticated USING (public.can_view_women_data(user_id, 'cycle'));

DROP POLICY IF EXISTS "Partners can view period logs" ON public.period_logs;
CREATE POLICY "Partners can view period logs" ON public.period_logs
  FOR SELECT TO authenticated USING (public.can_view_women_data(user_id, 'cycle'));

DROP POLICY IF EXISTS "Partners can view fertility predictions" ON public.fertility_predictions;
CREATE POLICY "Partners can view fertility predictions" ON public.fertility_predictions
  FOR SELECT TO authenticated USING (public.can_view_women_data(user_id, 'cycle'));

DROP POLICY IF EXISTS "Partners can view symptom logs" ON public.symptom_logs;
CREATE POLICY "Partners can view symptom logs" ON public.symptom_logs
  FOR SELECT TO authenticated USING (public.can_view_women_data(user_id, 'symptoms'));

DROP POLICY IF EXISTS "Partners can view daily log" ON public.women_daily_log;
CREATE POLICY "Partners can view daily log" ON public.women_daily_log
  FOR SELECT TO authenticated USING (public.can_view_women_data(user_id, 'symptoms'));

DROP POLICY IF EXISTS "Partners can view pregnancy profile" ON public.pregnancy_profiles;
CREATE POLICY "Partners can view pregnancy profile" ON public.pregnancy_profiles
  FOR SELECT TO authenticated USING (public.can_view_women_data(user_id, 'pregnancy'));

DROP POLICY IF EXISTS "Partners can view pregnancy logs" ON public.pregnancy_logs;
CREATE POLICY "Partners can view pregnancy logs" ON public.pregnancy_logs
  FOR SELECT TO authenticated USING (public.can_view_women_data(user_id, 'pregnancy'));

DROP POLICY IF EXISTS "Partners can view women profile" ON public.women_profiles;
CREATE POLICY "Partners can view women profile" ON public.women_profiles
  FOR SELECT TO authenticated USING (public.can_view_women_data(user_id, 'any'));

-- 2. Pharmacies cannot complete a delivery without the customer's code
CREATE OR REPLACE FUNCTION public.guard_delivery_order_writes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
DECLARE
  _stages text[] := ARRAY['assigned','accepted','picked_up','in_transit','delivered'];
  _old int; _new int;
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  -- A new delivery always starts at the first step.
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'assigned';
    NEW.delivered_at := NULL;
    RETURN NEW;
  END IF;

  IF NEW.order_id IS DISTINCT FROM OLD.order_id OR NEW.pharmacy_id IS DISTINCT FROM OLD.pharmacy_id
     OR NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN
    RAISE EXCEPTION 'A delivery cannot be moved to another order';
  END IF;

  -- The pharmacy that arranged the delivery sets the company and the fee, and may
  -- hand an unfinished delivery to a company again. It cannot move it forward.
  IF public.is_pharmacy_owner(OLD.pharmacy_id) THEN
    IF NEW.status IS DISTINCT FROM OLD.status
       AND (NEW.status IS DISTINCT FROM 'assigned' OR OLD.status = 'delivered') THEN
      RAISE EXCEPTION 'Only the delivery company can move a delivery forward, using the customer''s code to complete it';
    END IF;
    NEW.delivered_at := OLD.delivered_at;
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

DROP TRIGGER IF EXISTS trg_guard_delivery_order_writes ON public.delivery_orders;
CREATE TRIGGER trg_guard_delivery_order_writes
  BEFORE INSERT OR UPDATE ON public.delivery_orders
  FOR EACH ROW EXECUTE FUNCTION public.guard_delivery_order_writes();

-- 3. Only approved doctors manage availability
DROP POLICY IF EXISTS da_doc ON public.doctor_availability;
CREATE POLICY da_doc ON public.doctor_availability
  FOR ALL TO authenticated
  USING ((select auth.uid()) = doctor_id AND public.is_approved_doctor((select auth.uid())))
  WITH CHECK ((select auth.uid()) = doctor_id AND public.is_approved_doctor((select auth.uid())));