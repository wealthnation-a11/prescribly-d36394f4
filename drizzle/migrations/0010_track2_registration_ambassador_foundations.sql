-- 1. Water schedule: no ticking before the scheduled time
CREATE OR REPLACE FUNCTION public.guard_hydration_slot_time()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status IN ('taken','missed')
     AND (TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status)
     AND NEW.scheduled_at > now() + interval '1 minute'
     AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'It is not yet time for this glass of water';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_guard_hydration_slot_time
BEFORE INSERT OR UPDATE ON public.hydration_slots
FOR EACH ROW EXECUTE FUNCTION public.guard_hydration_slot_time();

-- 2. Registration email codes (server only)
CREATE TABLE public.registration_otps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  send_count integer NOT NULL DEFAULT 1,
  last_sent_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.registration_otps TO service_role;
ALTER TABLE public.registration_otps ENABLE ROW LEVEL SECURITY;

-- 3. Patient intake details
CREATE TABLE public.patient_intake (
  user_id uuid PRIMARY KEY,
  emergency_contact_name text,
  emergency_contact_phone text,
  emergency_contact_relationship text,
  medical_history text,
  allergies text,
  current_medications text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.patient_intake TO authenticated;
GRANT ALL ON public.patient_intake TO service_role;
ALTER TABLE public.patient_intake ENABLE ROW LEVEL SECURITY;
CREATE POLICY "intake_select" ON public.patient_intake FOR SELECT TO authenticated
USING (
  user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'))
  OR public.shares_care_relationship((select auth.uid()), user_id)
);
CREATE POLICY "intake_insert_own" ON public.patient_intake FOR INSERT TO authenticated
WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "intake_update_own" ON public.patient_intake FOR UPDATE TO authenticated
USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE TRIGGER trg_patient_intake_updated BEFORE UPDATE ON public.patient_intake
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. Prescriptions written inside a consultation
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS diagnosis text;
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS session_id uuid;
CREATE INDEX IF NOT EXISTS prescriptions_session_id_idx ON public.prescriptions (session_id);
CREATE INDEX IF NOT EXISTS prescriptions_patient_created_idx ON public.prescriptions (patient_id, created_at DESC);

-- 5. Ambassador program
CREATE TABLE public.ambassador_enrollments (
  user_id uuid PRIMARY KEY,
  referral_code text NOT NULL UNIQUE,
  agreed_terms_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ambassador_enrollments TO authenticated;
GRANT ALL ON public.ambassador_enrollments TO service_role;
ALTER TABLE public.ambassador_enrollments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "amb_enroll_select" ON public.ambassador_enrollments FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.ambassador_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL,
  referred_user_id uuid NOT NULL UNIQUE,
  referral_code text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ambassador_referrals_referrer_idx ON public.ambassador_referrals (referrer_id, created_at DESC);
GRANT SELECT ON public.ambassador_referrals TO authenticated;
GRANT ALL ON public.ambassador_referrals TO service_role;
ALTER TABLE public.ambassador_referrals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "amb_ref_select" ON public.ambassador_referrals FOR SELECT TO authenticated
USING (referrer_id = (select auth.uid()) OR referred_user_id = (select auth.uid())
       OR (select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.referral_earnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL,
  referred_user_id uuid NOT NULL,
  session_id uuid NOT NULL UNIQUE,
  amount numeric NOT NULL DEFAULT 500,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX referral_earnings_referrer_idx ON public.referral_earnings (referrer_id, created_at DESC);
GRANT SELECT ON public.referral_earnings TO authenticated;
GRANT ALL ON public.referral_earnings TO service_role;
ALTER TABLE public.referral_earnings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ref_earn_select" ON public.referral_earnings FOR SELECT TO authenticated
USING (referrer_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.ambassador_payout_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  bank_name text NOT NULL,
  account_number text NOT NULL,
  account_name text NOT NULL,
  amount numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  admin_notes text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ambassador_payout_user_idx ON public.ambassador_payout_requests (user_id, created_at DESC);
CREATE INDEX ambassador_payout_status_idx ON public.ambassador_payout_requests (status, created_at DESC);
GRANT SELECT, UPDATE ON public.ambassador_payout_requests TO authenticated;
GRANT ALL ON public.ambassador_payout_requests TO service_role;
ALTER TABLE public.ambassador_payout_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "amb_payout_select" ON public.ambassador_payout_requests FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "amb_payout_admin_update" ON public.ambassador_payout_requests FOR UPDATE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE TRIGGER trg_amb_payout_updated BEFORE UPDATE ON public.ambassador_payout_requests
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Join: accept the rules and get a friendly code
CREATE OR REPLACE FUNCTION public.join_ambassador_program()
RETURNS public.ambassador_enrollments
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _row public.ambassador_enrollments;
  _base text; _code text; _n int := 0;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  SELECT * INTO _row FROM public.ambassador_enrollments WHERE user_id = _uid;
  IF _row.user_id IS NOT NULL THEN RETURN _row; END IF;

  SELECT upper(left(regexp_replace(coalesce(first_name,''), '[^A-Za-z]', '', 'g'), 6)) INTO _base
    FROM public.profiles WHERE user_id = _uid;
  IF _base IS NULL OR _base = '' THEN _base := 'CARE'; END IF;
  LOOP
    _n := _n + 1;
    _code := 'PC-' || _base || lpad((floor(random() * (CASE WHEN _n > 20 THEN 9000 ELSE 90 END))::int + 10)::text, 2, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.ambassador_enrollments WHERE referral_code = _code);
  END LOOP;

  INSERT INTO public.ambassador_enrollments (user_id, referral_code)
  VALUES (_uid, _code) RETURNING * INTO _row;
  RETURN _row;
END $$;

-- Link a new patient to the ambassador whose link they used
CREATE OR REPLACE FUNCTION public.claim_referral(_code text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _referrer uuid; _clean text;
BEGIN
  IF _uid IS NULL OR _code IS NULL THEN RETURN false; END IF;
  _clean := upper(trim(_code));
  IF _clean !~ '^PC-[A-Z]{1,6}[0-9]{2,4}$' THEN RETURN false; END IF;
  SELECT user_id INTO _referrer FROM public.ambassador_enrollments
   WHERE referral_code = _clean AND status = 'active';
  IF _referrer IS NULL OR _referrer = _uid THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public.ambassador_referrals WHERE referred_user_id = _uid) THEN RETURN false; END IF;
  -- Only patients who have not yet completed a consultation count as referred
  IF EXISTS (SELECT 1 FROM public.consultation_sessions WHERE patient_id = _uid AND status = 'completed') THEN RETURN false; END IF;
  INSERT INTO public.ambassador_referrals (referrer_id, referred_user_id, referral_code)
  VALUES (_referrer, _uid, _clean) ON CONFLICT (referred_user_id) DO NOTHING;
  RETURN true;
END $$;

-- ₦500 to the referrer for every completed consultation of a referred patient
CREATE OR REPLACE FUNCTION public.credit_referral_on_completion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _referrer uuid;
BEGIN
  IF NEW.status = 'completed' AND NEW.doctor_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'completed') THEN
    SELECT r.referrer_id INTO _referrer
      FROM public.ambassador_referrals r
      JOIN public.ambassador_enrollments e ON e.user_id = r.referrer_id AND e.status = 'active'
     WHERE r.referred_user_id = NEW.patient_id;
    IF _referrer IS NOT NULL AND _referrer <> NEW.doctor_id THEN
      INSERT INTO public.referral_earnings (referrer_id, referred_user_id, session_id, amount)
      VALUES (_referrer, NEW.patient_id, NEW.id, 500)
      ON CONFLICT (session_id) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_credit_referral_on_completion
AFTER INSERT OR UPDATE ON public.consultation_sessions
FOR EACH ROW EXECUTE FUNCTION public.credit_referral_on_completion();

-- Dashboard figures for the signed-in ambassador
CREATE OR REPLACE FUNCTION public.get_ambassador_summary()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _enr public.ambassador_enrollments;
  _referred int; _patients int; _consults int; _earned numeric; _reserved numeric;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  SELECT * INTO _enr FROM public.ambassador_enrollments WHERE user_id = _uid;
  IF _enr.user_id IS NULL THEN RETURN jsonb_build_object('enrolled', false); END IF;

  SELECT count(*) INTO _referred FROM public.ambassador_referrals WHERE referrer_id = _uid;
  SELECT count(DISTINCT referred_user_id), count(*), coalesce(sum(amount), 0)
    INTO _patients, _consults, _earned FROM public.referral_earnings WHERE referrer_id = _uid;
  SELECT coalesce(sum(amount), 0) INTO _reserved FROM public.ambassador_payout_requests
   WHERE user_id = _uid AND status IN ('pending', 'approved', 'paid');

  RETURN jsonb_build_object(
    'enrolled', true,
    'referral_code', _enr.referral_code,
    'status', _enr.status,
    'joined_at', _enr.created_at,
    'referred_patients', _referred,
    'completed_patients', _patients,
    'completed_consultations', _consults,
    'total_earned', _earned,
    'available_balance', GREATEST(_earned - _reserved, 0),
    'milestone_target', 5,
    'history', coalesce((
      SELECT jsonb_agg(h ORDER BY h->>'joined_at' DESC) FROM (
        SELECT jsonb_build_object(
          'name', trim(coalesce(p.first_name, 'Patient') || ' ' || coalesce(left(p.last_name, 1) || '.', '')),
          'joined_at', r.created_at,
          'consultations', (SELECT count(*) FROM public.referral_earnings e WHERE e.referrer_id = _uid AND e.referred_user_id = r.referred_user_id),
          'earned', (SELECT coalesce(sum(e.amount), 0) FROM public.referral_earnings e WHERE e.referrer_id = _uid AND e.referred_user_id = r.referred_user_id),
          'last_consultation_at', (SELECT max(e.created_at) FROM public.referral_earnings e WHERE e.referrer_id = _uid AND e.referred_user_id = r.referred_user_id)
        ) AS h
        FROM public.ambassador_referrals r
        LEFT JOIN public.profiles p ON p.user_id = r.referred_user_id
        WHERE r.referrer_id = _uid
        ORDER BY r.created_at DESC LIMIT 200
      ) s), '[]'::jsonb)
  );
END $$;

-- Payout request: 5 referred patients with completed consultations, and within balance
CREATE OR REPLACE FUNCTION public.request_ambassador_payout(_bank_name text, _account_number text, _account_name text, _amount numeric)
RETURNS public.ambassador_payout_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _patients int; _earned numeric; _reserved numeric;
  _row public.ambassador_payout_requests;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.ambassador_enrollments WHERE user_id = _uid AND status = 'active') THEN
    RAISE EXCEPTION 'Join the ambassador program first';
  END IF;
  IF coalesce(trim(_bank_name), '') = '' OR length(_bank_name) > 80 THEN RAISE EXCEPTION 'Choose a bank'; END IF;
  IF coalesce(_account_number, '') !~ '^[0-9]{10}$' THEN RAISE EXCEPTION 'Account number must be 10 digits'; END IF;
  IF length(coalesce(trim(_account_name), '')) < 3 OR length(_account_name) > 120 THEN RAISE EXCEPTION 'Enter the account name'; END IF;

  SELECT count(DISTINCT referred_user_id), coalesce(sum(amount), 0) INTO _patients, _earned
    FROM public.referral_earnings WHERE referrer_id = _uid;
  IF _patients < 5 THEN
    RAISE EXCEPTION 'You need 5 referred patients with completed consultations before withdrawing';
  END IF;
  SELECT coalesce(sum(amount), 0) INTO _reserved FROM public.ambassador_payout_requests
   WHERE user_id = _uid AND status IN ('pending', 'approved', 'paid');
  IF _amount IS NULL OR _amount <= 0 OR _amount > (_earned - _reserved) THEN
    RAISE EXCEPTION 'Amount is more than your available balance';
  END IF;

  INSERT INTO public.ambassador_payout_requests (user_id, bank_name, account_number, account_name, amount)
  VALUES (_uid, trim(_bank_name), _account_number, trim(_account_name), _amount)
  RETURNING * INTO _row;
  RETURN _row;
END $$;

REVOKE EXECUTE ON FUNCTION public.join_ambassador_program() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.claim_referral(text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.get_ambassador_summary() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.request_ambassador_payout(text, text, text, numeric) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.join_ambassador_program() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.claim_referral(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_ambassador_summary() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.request_ambassador_payout(text, text, text, numeric) TO authenticated, service_role;