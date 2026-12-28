CREATE TABLE public.automation_preferences (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(user_id) ON DELETE CASCADE,
 timezone text NOT NULL DEFAULT 'UTC', wellness_enabled boolean NOT NULL DEFAULT true,
 emails_enabled boolean NOT NULL DEFAULT true, updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.automation_preferences TO authenticated;
GRANT ALL ON public.automation_preferences TO service_role;
ALTER TABLE public.automation_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY automation_preferences_own ON public.automation_preferences FOR ALL TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
CREATE FUNCTION public.validate_automation_timezone() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=NEW.timezone) THEN RAISE EXCEPTION 'Choose a valid time zone'; END IF; NEW.updated_at:=now(); RETURN NEW; END $$;
CREATE TRIGGER automation_timezone BEFORE INSERT OR UPDATE ON public.automation_preferences FOR EACH ROW EXECUTE FUNCTION public.validate_automation_timezone();
CREATE FUNCTION public.set_my_automation_timezone(p_timezone text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF; INSERT INTO public.automation_preferences(user_id,timezone) VALUES(auth.uid(),p_timezone) ON CONFLICT(user_id) DO UPDATE SET timezone=EXCLUDED.timezone WHERE automation_preferences.timezone IS DISTINCT FROM EXCLUDED.timezone; END $$;
REVOKE ALL ON FUNCTION public.set_my_automation_timezone(text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.set_my_automation_timezone(text) TO authenticated;
CREATE TABLE public.automation_emails (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
 kind text NOT NULL,event_key text NOT NULL,source_id uuid,payload jsonb NOT NULL DEFAULT '{}'::jsonb,
 fire_at timestamptz NOT NULL DEFAULT now(),claimed_at timestamptz,lease_token uuid,attempts integer NOT NULL DEFAULT 0,
 sent_at timestamptz,cancelled_at timestamptz, UNIQUE(user_id,kind,event_key)
);
GRANT ALL ON public.automation_emails TO service_role;
ALTER TABLE public.automation_emails ENABLE ROW LEVEL SECURITY;
CREATE INDEX automation_emails_due ON public.automation_emails(fire_at,id) WHERE sent_at IS NULL AND cancelled_at IS NULL;
CREATE INDEX automation_emails_user ON public.automation_emails(user_id);
CREATE FUNCTION public.queue_ambassador_celebration() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE n int; BEGIN
 BEGIN
 PERFORM 1 FROM public.ambassador_enrollments WHERE user_id=NEW.referrer_id FOR UPDATE;
 INSERT INTO public.automation_emails(user_id,kind,event_key,source_id,payload) VALUES(NEW.referrer_id,'ambassador_earning',NEW.id::text,NEW.id,jsonb_build_object('amount',NEW.amount)) ON CONFLICT DO NOTHING;
 INSERT INTO public.notifications(user_id,title,message,type,metadata) VALUES(NEW.referrer_id,'You just earned ₦'||trim(to_char(NEW.amount,'FM999,999,990'))||'! 🎉','A patient you referred completed a consultation. Thank you for sharing care with PrescriblyCare.','ambassador',jsonb_build_object('url','/ambassador'));
 SELECT count(DISTINCT referred_user_id) INTO n FROM public.referral_earnings WHERE referrer_id=NEW.referrer_id;
 IF n>=5 THEN
   INSERT INTO public.automation_emails(user_id,kind,event_key,payload) VALUES(NEW.referrer_id,'ambassador_milestone','five-patients',jsonb_build_object('patients',n)) ON CONFLICT DO NOTHING;
   IF FOUND THEN INSERT INTO public.notifications(user_id,title,message,type,metadata) VALUES(NEW.referrer_id,'Withdrawal unlocked! You are an MVP 🏆','Five patients you referred have completed consultations. You can now request a payout of your ambassador earnings.','ambassador',jsonb_build_object('url','/ambassador')); END IF;
 END IF;
 EXCEPTION WHEN OTHERS THEN NULL; END;
 RETURN NEW; END $$;
CREATE TRIGGER ambassador_celebration AFTER INSERT ON public.referral_earnings FOR EACH ROW EXECUTE FUNCTION public.queue_ambassador_celebration();
CREATE FUNCTION public.queue_consultation_recovery() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 BEGIN
 IF NEW.status='pending_payment' AND NEW.fee>0 THEN INSERT INTO public.automation_emails(user_id,kind,event_key,source_id,fire_at) VALUES(NEW.patient_id,'consultation_recovery',NEW.id::text,NEW.id,NEW.created_at+interval '25 minutes') ON CONFLICT DO NOTHING; END IF;
 IF TG_OP='UPDATE' AND NEW.status IS DISTINCT FROM 'pending_payment' THEN UPDATE public.automation_emails SET cancelled_at=now() WHERE kind='consultation_recovery' AND source_id=NEW.id AND sent_at IS NULL; END IF;

 EXCEPTION WHEN OTHERS THEN NULL; END;
 RETURN NEW; END $$;
CREATE TRIGGER consultation_recovery AFTER INSERT OR UPDATE OF status ON public.consultation_sessions FOR EACH ROW EXECUTE FUNCTION public.queue_consultation_recovery();
CREATE FUNCTION public.queue_lab_ready_email() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 BEGIN
 IF TG_TABLE_NAME='lab_orders' THEN
   IF NEW.status='completed' AND nullif(trim(NEW.result_url),'') IS NOT NULL THEN INSERT INTO public.automation_emails(user_id,kind,event_key,source_id,payload) VALUES(NEW.patient_id,'lab_ready','lab:'||NEW.id::text,NEW.id,jsonb_build_object('url','/consultation/labs','source','lab')) ON CONFLICT DO NOTHING; END IF;
 ELSE
   IF NEW.status='paid' THEN INSERT INTO public.automation_emails(user_id,kind,event_key,source_id,payload) VALUES(NEW.user_id,'lab_ready','scan:'||NEW.id::text,NEW.id,jsonb_build_object('url','/scan-results/'||NEW.id::text,'source','scan')) ON CONFLICT DO NOTHING; END IF;
 END IF;
 EXCEPTION WHEN OTHERS THEN NULL; END;
 RETURN NEW; END $$;
CREATE TRIGGER lab_ready_email AFTER INSERT OR UPDATE OF status,result_url ON public.lab_orders FOR EACH ROW EXECUTE FUNCTION public.queue_lab_ready_email();
CREATE TRIGGER scan_ready_email AFTER UPDATE OF status ON public.medical_result_scans FOR EACH ROW EXECUTE FUNCTION public.queue_lab_ready_email();
CREATE FUNCTION public.phase3_email_eligible(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.automation_emails e JOIN auth.users u ON u.id=e.user_id LEFT JOIN public.automation_preferences ap ON ap.user_id=e.user_id WHERE e.id=p_id AND e.cancelled_at IS NULL AND u.email_confirmed_at IS NOT NULL AND coalesce(ap.emails_enabled,true) AND (e.kind<>'consultation_recovery' OR EXISTS(SELECT 1 FROM public.consultation_sessions c WHERE c.id=e.source_id AND c.status='pending_payment' AND c.fee>0 AND c.started_at IS NULL AND c.created_at>now()-interval '24 hours')) AND (e.kind<>'lab_ready' OR ((e.payload->>'source'='lab' AND EXISTS(SELECT 1 FROM public.lab_orders l WHERE l.id=e.source_id AND l.status='completed' AND nullif(trim(l.result_url),'') IS NOT NULL)) OR (e.payload->>'source'='scan' AND EXISTS(SELECT 1 FROM public.medical_result_scans s WHERE s.id=e.source_id AND s.status='paid'))))) $$;
CREATE FUNCTION public.claim_phase3_emails(p_limit integer DEFAULT 30) RETURNS TABLE(id uuid,lease_token uuid,email text,first_name text,kind text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 RETURN QUERY WITH due AS (SELECT e.id FROM public.automation_emails e WHERE e.sent_at IS NULL AND e.cancelled_at IS NULL AND e.fire_at<=now() AND e.attempts<5 AND (e.claimed_at IS NULL OR e.claimed_at<now()-interval '15 minutes') AND public.phase3_email_eligible(e.id) ORDER BY e.fire_at,e.id LIMIT LEAST(GREATEST(p_limit,1),100) FOR UPDATE SKIP LOCKED), claimed AS (UPDATE public.automation_emails e SET claimed_at=now(),lease_token=gen_random_uuid(),attempts=e.attempts+1 FROM due WHERE e.id=due.id RETURNING e.*) SELECT c.id,c.lease_token,u.email::text,p.first_name,c.kind,c.payload FROM claimed c JOIN auth.users u ON u.id=c.user_id JOIN public.profiles p ON p.user_id=c.user_id;
 END $$;
CREATE FUNCTION public.ack_phase3_email(p_id uuid,p_lease uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN UPDATE public.automation_emails SET sent_at=now() WHERE id=p_id AND lease_token=p_lease AND sent_at IS NULL; RETURN FOUND; END $$;
REVOKE ALL ON FUNCTION public.phase3_email_eligible(uuid),public.claim_phase3_emails(integer),public.ack_phase3_email(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.phase3_email_eligible(uuid),public.claim_phase3_emails(integer),public.ack_phase3_email(uuid,uuid) TO service_role;
-- This is a server-only helper; calendar occurrences use the saved IANA zone, not +24-hour repeats.
CREATE FUNCTION public.put_local_push(p_user uuid,p_key text,p_title text,p_body text,p_url text,p_day date,p_time time,p_zone text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE at_time timestamptz; BEGIN
 at_time:=(p_day+p_time) AT TIME ZONE p_zone;
 IF at_time < now()-interval '70 seconds' THEN RETURN; END IF;
 INSERT INTO public.scheduled_push(user_id,tag,title,body,url,fire_at,repeat_daily) VALUES(p_user,'local:'||p_key||':'||p_day::text,p_title,p_body,p_url,at_time,false) ON CONFLICT(user_id,tag) DO NOTHING;
 END $$;
CREATE FUNCTION public.clear_changed_local_pushes() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN DELETE FROM public.scheduled_push WHERE user_id=NEW.user_id AND tag LIKE 'local:%' AND sent_at IS NULL; RETURN NEW; END $$;
CREATE TRIGGER reset_local_automation AFTER UPDATE ON public.automation_preferences FOR EACH ROW EXECUTE FUNCTION public.clear_changed_local_pushes();
CREATE TRIGGER reset_women_automation AFTER UPDATE OF mode,notifications_enabled,last_period_start,avg_cycle_length,avg_period_length,lmp_date,due_date ON public.women_profiles FOR EACH ROW EXECUTE FUNCTION public.clear_changed_local_pushes();
CREATE FUNCTION public.materialize_local_pushes(p_offset integer DEFAULT 0,p_limit integer DEFAULT 200) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE pref record; wp public.women_profiles; day date; anchor date; current_start date; next_period date; ovulation date; lmp date; cycle_len int; period_len int; n int:=0; week int; BEGIN
 FOR pref IN SELECT ap.* FROM public.automation_preferences ap JOIN public.profiles p ON p.user_id=ap.user_id WHERE p.role IN ('patient','user') ORDER BY ap.user_id LIMIT LEAST(GREATEST(p_limit,1),500) OFFSET GREATEST(p_offset,0) LOOP
  n:=n+1; SELECT * INTO wp FROM public.women_profiles WHERE user_id=pref.user_id;
  FOR day IN SELECT generate_series((now() AT TIME ZONE pref.timezone)::date::timestamp,((now() AT TIME ZONE pref.timezone)::date+1)::timestamp,'1 day')::date LOOP
   IF pref.wellness_enabled THEN
    PERFORM public.put_local_push(pref.user_id,'morning','A fresh start with PrescriblyCare ☀️','Your daily health challenges are ready. Small steps today can make a big difference.','/health-challenges',day,'06:00',pref.timezone);
    PERFORM public.put_local_push(pref.user_id,'water','A refreshing start 💧','Take a moment for your morning water. Keep caring for yourself with PrescriblyCare.','/health-challenges/hydration',day,'08:00',pref.timezone);
    PERFORM public.put_local_push(pref.user_id,'bedtime','Time to wind down 🌙','Set your sleep time and give yourself a restful evening. PrescriblyCare is here for tomorrow.','/health-challenges/sleep',day,'20:00',pref.timezone);
   END IF;
   IF wp.notifications_enabled IS TRUE THEN
    IF wp.mode='cycle' AND wp.last_period_start IS NOT NULL AND day>=wp.last_period_start THEN
      cycle_len:=LEAST(GREATEST(coalesce(wp.avg_cycle_length,28),15),60); period_len:=LEAST(GREATEST(coalesce(wp.avg_period_length,5),1),14);
      anchor:=wp.last_period_start; current_start:=anchor+((day-anchor)/cycle_len)*cycle_len; next_period:=current_start+cycle_len; ovulation:=current_start+cycle_len-14;
      IF day=next_period-2 THEN PERFORM public.put_local_push(pref.user_id,'period-soon:'||current_start,'A little care for the days ahead 💗','Your period may be approaching. Be gentle with yourself and keep tracking with PrescriblyCare. Predictions can vary.','/womens-health',day,'09:00',pref.timezone); END IF;
      IF day=current_start+period_len-1 THEN PERFORM public.put_local_push(pref.user_id,'period-end:'||current_start,'You deserve a gentle day 💗','Your period may be winding down. Take a moment to check in and keep caring for yourself with PrescriblyCare.','/womens-health',day,'09:00',pref.timezone); END IF;
      IF day=ovulation-5 THEN PERFORM public.put_local_push(pref.user_id,'fertile:'||current_start,'Your cycle check-in is ready 🌸','Your predicted fertile window may be starting. Review your tracker in PrescriblyCare. Estimates are not contraception.','/womens-health',day,'09:00',pref.timezone); END IF;
      IF day=ovulation THEN PERFORM public.put_local_push(pref.user_id,'ovulation:'||current_start,'A moment for your wellbeing 🌸','Your tracker estimates ovulation around today. Listen to your body and keep tracking with PrescriblyCare.','/womens-health',day,'09:00',pref.timezone); END IF;
    ELSIF wp.mode='pregnancy' THEN
      lmp:=wp.lmp_date; IF lmp IS NULL AND wp.due_date IS NOT NULL THEN lmp:=wp.due_date-280; END IF;
      IF lmp IS NULL THEN SELECT coalesce(pp.lmp_date,pp.due_date-280) INTO lmp FROM public.pregnancy_profiles pp WHERE pp.user_id=pref.user_id; END IF;
      IF lmp IS NOT NULL AND day>=lmp AND day-lmp<=294 AND (day-lmp)%7=0 THEN week:=(day-lmp)/7; PERFORM public.put_local_push(pref.user_id,'pregnancy:'||lmp||':'||week,'Another week of care 💛','Your weekly pregnancy guide is ready. Celebrate the little milestones and keep checking in with PrescriblyCare.','/womens-health/pregnancy',day,'09:00',pref.timezone); END IF;
    END IF;
    IF wp.mode IN ('cycle','pregnancy') THEN PERFORM public.put_local_push(pref.user_id,'women-checkin','How are you feeling today? 💗','A quick check-in can help you understand your wellbeing. Your PrescriblyCare tracker is here for you.','/womens-health',day,'19:00',pref.timezone); END IF;
   END IF;
  END LOOP;
 END LOOP; RETURN n; END $$;
REVOKE ALL ON FUNCTION public.put_local_push(uuid,text,text,text,text,date,time,text),public.materialize_local_pushes(integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.put_local_push(uuid,text,text,text,text,date,time,text),public.materialize_local_pushes(integer,integer) TO service_role;
