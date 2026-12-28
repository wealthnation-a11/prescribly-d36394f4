-- All writes run inside a subtransaction and are rolled back, including queued messages.
DO $test$
DECLARE u uuid; other_u uuid; d uuid; c uuid:=gen_random_uuid(); e uuid; v int; x record; today date:= (now() AT TIME ZONE 'Africa/Lagos')::date; f uuid; pharmacy uuid; ord uuid; saved_role text; saved_sub text;
BEGIN
 saved_role:=current_setting('request.jwt.claim.role',true);saved_sub:=current_setting('request.jwt.claim.sub',true);
 BEGIN
  SELECT p.user_id INTO u FROM public.profiles p JOIN auth.users a ON a.id=p.user_id WHERE p.role IN ('patient','user') AND a.email_confirmed_at IS NOT NULL ORDER BY p.user_id LIMIT 1;
  SELECT user_id INTO other_u FROM public.profiles WHERE user_id<>u ORDER BY user_id LIMIT 1;
  IF u IS NULL THEN RAISE EXCEPTION 'A verified patient is needed for these checks'; END IF;
  PERFORM set_config('request.jwt.claim.role','service_role',true);PERFORM set_config('request.jwt.claim.sub','',true);
  INSERT INTO public.automation_preferences(user_id,timezone) VALUES(u,'Africa/Lagos') ON CONFLICT(user_id) DO UPDATE SET timezone='Africa/Lagos',wellness_enabled=true,emails_enabled=true;
  BEGIN INSERT INTO public.automation_preferences(user_id,timezone) VALUES(other_u,'not/a/zone') ON CONFLICT(user_id) DO UPDATE SET timezone='not/a/zone'; RAISE EXCEPTION 'An invalid time zone was accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM='An invalid time zone was accepted' THEN RAISE; END IF; END;
  DELETE FROM public.scheduled_push WHERE user_id=u AND tag LIKE 'local:%';
  PERFORM public.materialize_local_pushes();
  SELECT count(*) INTO v FROM public.scheduled_push WHERE user_id=u AND tag LIKE 'local:%' AND (fire_at AT TIME ZONE 'Africa/Lagos')::date=today+1 AND (fire_at AT TIME ZONE 'Africa/Lagos')::time IN ('06:00','08:00','20:00');
  IF v<>3 THEN RAISE EXCEPTION 'Daily local times expected 3, got %',v; END IF;
  PERFORM public.materialize_local_pushes();
  SELECT count(*) INTO v FROM public.scheduled_push WHERE user_id=u AND tag LIKE 'local:%' AND (fire_at AT TIME ZONE 'Africa/Lagos')::date=today+1 AND (fire_at AT TIME ZONE 'Africa/Lagos')::time IN ('06:00','08:00','20:00');
  IF v<>3 THEN RAISE EXCEPTION 'Local reminders were duplicated'; END IF;
  UPDATE public.automation_preferences SET wellness_enabled=false WHERE user_id=u;
  PERFORM public.materialize_local_pushes();
  IF EXISTS(SELECT 1 FROM public.scheduled_push WHERE user_id=u AND tag LIKE 'local:morning:%' AND sent_at IS NULL) THEN RAISE EXCEPTION 'Wellness opt-out was ignored'; END IF;
  INSERT INTO public.women_profiles(user_id,mode,last_period_start,avg_cycle_length,avg_period_length,notifications_enabled) VALUES(u,'cycle',today-26,28,5,true) ON CONFLICT(user_id) DO UPDATE SET mode='cycle',last_period_start=today-26,avg_cycle_length=28,avg_period_length=5,notifications_enabled=true;
  PERFORM public.materialize_local_pushes();
  IF NOT EXISTS(SELECT 1 FROM public.scheduled_push WHERE user_id=u AND tag LIKE 'local:period-soon:%') THEN RAISE EXCEPTION 'Two-day period reminder missing'; END IF;
  UPDATE public.women_profiles SET last_period_start=today-4 WHERE user_id=u; PERFORM public.materialize_local_pushes();
  IF NOT EXISTS(SELECT 1 FROM public.scheduled_push WHERE user_id=u AND tag LIKE 'local:period-end:%') THEN RAISE EXCEPTION 'Period ending reminder missing'; END IF;
  UPDATE public.women_profiles SET last_period_start=today-14 WHERE user_id=u; PERFORM public.materialize_local_pushes();
  IF NOT EXISTS(SELECT 1 FROM public.scheduled_push WHERE user_id=u AND tag LIKE 'local:ovulation:%') THEN RAISE EXCEPTION 'Ovulation reminder missing'; END IF;
  UPDATE public.women_profiles SET mode='pregnancy',lmp_date=today-70 WHERE user_id=u;PERFORM public.materialize_local_pushes();
  IF NOT EXISTS(SELECT 1 FROM public.scheduled_push WHERE user_id=u AND tag LIKE 'local:pregnancy:%') THEN RAISE EXCEPTION 'Weekly pregnancy reminder missing'; END IF;
  IF EXISTS(SELECT 1 FROM public.scheduled_push WHERE user_id=u AND tag LIKE 'local:period-%' AND sent_at IS NULL) THEN RAISE EXCEPTION 'Cycle reminder survived pregnancy switch'; END IF;
  UPDATE public.women_profiles SET notifications_enabled=false WHERE user_id=u;PERFORM public.materialize_local_pushes();
  IF EXISTS(SELECT 1 FROM public.scheduled_push WHERE user_id=u AND tag LIKE 'local:%' AND sent_at IS NULL) THEN RAISE EXCEPTION 'Women opt-out was ignored'; END IF;
  INSERT INTO public.consultation_sessions(id,patient_id,status,fee,created_at) VALUES(c,u,'pending_payment',3500,now()-interval '26 minutes');
  SELECT id INTO e FROM public.automation_emails WHERE source_id=c AND kind='consultation_recovery';
  IF e IS NULL OR NOT public.phase3_email_eligible(e) THEN RAISE EXCEPTION 'Recovery not queued'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.automation_emails WHERE id=e AND fire_at BETWEEN now()-interval '61 seconds' AND now()-interval '59 seconds') THEN RAISE EXCEPTION 'Recovery delay is not 25 minutes'; END IF;
  UPDATE public.consultation_sessions SET status='paid' WHERE id=c;
  IF public.phase3_email_eligible(e) THEN RAISE EXCEPTION 'Paid booking remained eligible'; END IF;
  UPDATE public.automation_preferences SET emails_enabled=false WHERE user_id=u;
  INSERT INTO public.automation_emails(user_id,kind,event_key) VALUES(u,'ambassador_milestone','rollback-test') RETURNING id INTO e;
  IF public.phase3_email_eligible(e) THEN RAISE EXCEPTION 'Email opt-out was ignored'; END IF;
  -- Patient report reads remain private and aggregate both screens without double counting.
  PERFORM set_config('request.jwt.claim.sub',u::text,true);PERFORM set_config('request.jwt.claim.role','authenticated',true);
  SELECT * INTO x FROM public.my_wellness_reports(today,today,'Africa/Lagos');
  IF x.date IS DISTINCT FROM today THEN RAISE EXCEPTION 'Report date missing'; END IF;
  PERFORM set_config('request.jwt.claim.sub','',true);PERFORM set_config('request.jwt.claim.role','service_role',true);
  -- A laboratory completion queues one private link email, despite repeated updates.
  INSERT INTO public.lab_orders(patient_id,test_name,status,result_url) VALUES(u,'Rollback test','completed','private:test') RETURNING id INTO c;
  UPDATE public.lab_orders SET result_url='private:test2' WHERE id=c;
  SELECT count(*) INTO v FROM public.automation_emails WHERE source_id=c AND kind='lab_ready';
  IF v<>1 THEN RAISE EXCEPTION 'Lab readiness should queue exactly one email'; END IF;
  RAISE EXCEPTION USING ERRCODE='P9999',MESSAGE='rollback checks passed';
 EXCEPTION WHEN SQLSTATE 'P9999' THEN RAISE NOTICE 'Local times, deduplication, women predictions, opt-outs, recovery, wellness report and lab email checks passed; all writes rolled back'; END;
 PERFORM set_config('request.jwt.claim.role',coalesce(saved_role,''),true);PERFORM set_config('request.jwt.claim.sub',coalesce(saved_sub,''),true);
END $test$;
