CREATE OR REPLACE FUNCTION public.request_ambassador_payout(_bank_name text, _account_number text, _account_name text, _amount numeric)
RETURNS public.ambassador_payout_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 _uid uuid := auth.uid(); _patients int; _earned numeric; _reserved numeric; _row public.ambassador_payout_requests;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
 PERFORM 1 FROM public.ambassador_enrollments WHERE user_id = _uid AND status = 'active' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Join the ambassador program first'; END IF;
 IF coalesce(trim(_bank_name), '') = '' OR length(_bank_name) > 80 THEN RAISE EXCEPTION 'Choose a bank'; END IF;
 IF coalesce(_account_number, '') !~ '^[0-9]{10}$' THEN RAISE EXCEPTION 'Account number must be 10 digits'; END IF;
 IF length(coalesce(trim(_account_name), '')) < 3 OR length(_account_name) > 120 THEN RAISE EXCEPTION 'Enter the account name'; END IF;
 SELECT count(DISTINCT referred_user_id), coalesce(sum(amount),0) INTO _patients,_earned FROM public.referral_earnings WHERE referrer_id=_uid;
 IF _patients < 5 THEN RAISE EXCEPTION 'You need 5 referred patients with completed consultations before withdrawing'; END IF;
 SELECT coalesce(sum(amount),0) INTO _reserved FROM public.ambassador_payout_requests WHERE user_id=_uid AND status IN ('pending','approved','paid');
 IF _amount IS NULL OR _amount <= 0 OR _amount > (_earned-_reserved) THEN RAISE EXCEPTION 'Amount is more than your available balance'; END IF;
 INSERT INTO public.ambassador_payout_requests(user_id,bank_name,account_number,account_name,amount) VALUES(_uid,trim(_bank_name),_account_number,trim(_account_name),_amount) RETURNING * INTO _row;
 RETURN _row;
END $$;
CREATE OR REPLACE FUNCTION public.admin_appointment_stats() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT jsonb_build_object('total',count(*),'pending',count(*) FILTER (WHERE status='pending'),'approved',count(*) FILTER (WHERE status='approved'),'completed',count(*) FILTER (WHERE status='completed'),'cancelled',count(*) FILTER (WHERE status='cancelled'),'today',count(*) FILTER (WHERE scheduled_date=CURRENT_DATE),'total_revenue',coalesce(sum(payment_amount) FILTER (WHERE status='completed'),0)) FROM public.appointments;
$$;
REVOKE ALL ON FUNCTION public.admin_appointment_stats() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_appointment_stats() TO service_role;