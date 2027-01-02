-- Prepared while Cloud is paused. Apply verbatim through the migration tool once awake.
-- Clinical source tables remain unchanged; these tables store preferences, sharing and adherence only.
CREATE TABLE public.care_preferences (
 user_id uuid PRIMARY KEY, seen_intros text[] NOT NULL DEFAULT '{}', language text NOT NULL DEFAULT 'en',
 speak_replies boolean NOT NULL DEFAULT false, sosa_passport_allowed boolean NOT NULL DEFAULT false,
 follow_up_dismissed_until timestamptz, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.health_passports (
 user_id uuid PRIMARY KEY, passport_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 blood_group text, genotype text, allergies text, conditions text, emergency_contact text,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.passport_shares (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), patient_id uuid NOT NULL, doctor_id uuid NOT NULL,
 sections text[] NOT NULL, expires_at timestamptz NOT NULL, revoked_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX passport_shares_patient_idx ON public.passport_shares(patient_id,created_at DESC);
CREATE INDEX passport_shares_doctor_idx ON public.passport_shares(doctor_id,patient_id,expires_at);
CREATE TABLE public.passport_access_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), patient_id uuid NOT NULL, doctor_id uuid NOT NULL,
 share_id uuid NOT NULL REFERENCES public.passport_shares(id), sections text[] NOT NULL, viewed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX passport_access_logs_patient_idx ON public.passport_access_logs(patient_id,viewed_at DESC);
CREATE INDEX passport_access_logs_doctor_idx ON public.passport_access_logs(doctor_id);
CREATE INDEX passport_access_logs_share_idx ON public.passport_access_logs(share_id);
CREATE TABLE public.caretrack_plans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, doctor_id uuid NOT NULL,
 prescription_source text NOT NULL CHECK(prescription_source IN ('prescriptions','patient_prescriptions','prescriptions_v2')),
 prescription_id uuid NOT NULL, medication_index integer NOT NULL DEFAULT 0, medicine text NOT NULL, dosage text,
 frequency text NOT NULL, instructions text, course_days integer NOT NULL CHECK(course_days BETWEEN 1 AND 365),
 start_date date NOT NULL, times text[] NOT NULL, timezone text NOT NULL, reminders boolean NOT NULL DEFAULT true,
 remind_again boolean NOT NULL DEFAULT true, status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','paused','completed')),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,prescription_source,prescription_id,medication_index)
);
CREATE INDEX caretrack_plans_user_idx ON public.caretrack_plans(user_id,created_at DESC);
CREATE INDEX caretrack_plans_doctor_idx ON public.caretrack_plans(doctor_id);
CREATE TABLE public.caretrack_doses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), plan_id uuid NOT NULL REFERENCES public.caretrack_plans(id), user_id uuid NOT NULL,
 scheduled_at timestamptz NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','taken_on_time','taken_late','skipped')),
 taken_at timestamptz, snoozed_until timestamptz, UNIQUE(plan_id,scheduled_at)
);
CREATE INDEX caretrack_doses_user_idx ON public.caretrack_doses(user_id,scheduled_at);
CREATE INDEX caretrack_doses_plan_idx ON public.caretrack_doses(plan_id,scheduled_at);
CREATE TABLE public.caretrack_reward_settings (
 id boolean PRIMARY KEY DEFAULT true CHECK(id), dose_points integer NOT NULL DEFAULT 10 CHECK(dose_points BETWEEN 0 AND 100),
 course_points integer NOT NULL DEFAULT 50 CHECK(course_points BETWEEN 0 AND 1000),
 on_time_minutes integer NOT NULL DEFAULT 30 CHECK(on_time_minutes BETWEEN 1 AND 120),
 short_streak_days integer NOT NULL DEFAULT 7 CHECK(short_streak_days BETWEEN 1 AND 365),
 long_streak_days integer NOT NULL DEFAULT 30 CHECK(long_streak_days BETWEEN 1 AND 365)
);
INSERT INTO public.caretrack_reward_settings(id) VALUES(true);
CREATE TABLE public.caretrack_rewards (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, reward_key text NOT NULL, points integer NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,reward_key)
);
CREATE INDEX caretrack_rewards_user_idx ON public.caretrack_rewards(user_id,created_at DESC);
-- Owner-editable preferences/profile; no clinical or financial privileges.
GRANT SELECT,INSERT,UPDATE ON public.care_preferences,public.health_passports TO authenticated;
GRANT SELECT ON public.passport_shares,public.passport_access_logs,public.caretrack_plans,public.caretrack_doses,public.caretrack_rewards,public.caretrack_reward_settings TO authenticated;
GRANT UPDATE ON public.caretrack_reward_settings TO authenticated;
GRANT ALL ON public.care_preferences,public.health_passports,public.passport_shares,public.passport_access_logs,public.caretrack_plans,public.caretrack_doses,public.caretrack_rewards,public.caretrack_reward_settings TO service_role;
ALTER TABLE public.care_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_passports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.passport_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.passport_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.caretrack_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.caretrack_doses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.caretrack_rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.caretrack_reward_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY care_preferences_read ON public.care_preferences FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY care_preferences_insert ON public.care_preferences FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY care_preferences_update ON public.care_preferences FOR UPDATE TO authenticated USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY health_passports_read ON public.health_passports FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY health_passports_insert ON public.health_passports FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY health_passports_update ON public.health_passports FOR UPDATE TO authenticated USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY passport_shares_read ON public.passport_shares FOR SELECT TO authenticated USING(patient_id=(select auth.uid()) OR doctor_id=(select auth.uid()));
CREATE POLICY passport_access_read ON public.passport_access_logs FOR SELECT TO authenticated USING(patient_id=(select auth.uid()));
CREATE POLICY caretrack_plans_read ON public.caretrack_plans FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY caretrack_doses_read ON public.caretrack_doses FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY caretrack_rewards_read ON public.caretrack_rewards FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY caretrack_settings_read ON public.caretrack_reward_settings FOR SELECT TO authenticated USING(true);
CREATE POLICY caretrack_settings_update ON public.caretrack_reward_settings FOR UPDATE TO authenticated USING((select public.has_role((select auth.uid()),'admin'))) WITH CHECK((select public.has_role((select auth.uid()),'admin')));

-- Previous-doctor list is derived from real completed encounters, never browser-supplied IDs.
CREATE FUNCTION public.my_previous_doctors() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.last_visit DESC),'[]'::jsonb) FROM (
 SELECT d.user_id AS doctor_id,concat_ws(' ',p.first_name,p.last_name) AS name,d.specialization,p.avatar_url,max(e.visited_at) AS last_visit
 FROM (
 SELECT doctor_id,coalesce(ended_at,created_at) AS visited_at FROM public.consultation_sessions WHERE patient_id=auth.uid() AND status='completed' AND doctor_id IS NOT NULL
 UNION ALL SELECT doctor_id,created_at FROM public.appointments WHERE patient_id=auth.uid() AND status='completed'
 ) e JOIN public.doctors d ON d.user_id=e.doctor_id JOIN public.profiles p ON p.user_id=d.user_id
 WHERE d.verification_status='approved' GROUP BY d.user_id,p.first_name,p.last_name,d.specialization,p.avatar_url ORDER BY max(e.visited_at) DESC LIMIT 30
 ) x;
$$;
CREATE FUNCTION public.share_my_passport(p_doctor uuid,p_sections text[],p_hours integer) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid;
BEGIN
 IF auth.uid() IS NULL OR p_hours NOT IN (24,168,720) OR cardinality(p_sections)=0 OR NOT p_sections <@ ARRAY['prescriptions','labs','visits','measurements','documents']::text[] THEN RAISE EXCEPTION 'Invalid share'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.my_previous_doctors()) x WHERE x->>'doctor_id'=p_doctor::text) THEN RAISE EXCEPTION 'Choose a doctor you consulted'; END IF;
 INSERT INTO public.passport_shares(patient_id,doctor_id,sections,expires_at) VALUES(auth.uid(),p_doctor,p_sections,now()+make_interval(hours=>p_hours)) RETURNING id INTO v_id;
 RETURN v_id;
END $$;
CREATE FUNCTION public.revoke_my_passport(p_share uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN UPDATE public.passport_shares SET revoked_at=now() WHERE id=p_share AND patient_id=auth.uid(); IF NOT FOUND THEN RAISE EXCEPTION 'Share not found'; END IF; END $$;
CREATE FUNCTION public.award_caretrack_reward(p_user uuid,p_key text,p_points integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 INSERT INTO public.caretrack_rewards(user_id,reward_key,points) VALUES(p_user,p_key,p_points) ON CONFLICT DO NOTHING;
 IF FOUND AND p_points>0 THEN
  INSERT INTO public.user_points(user_id,points,level) VALUES(p_user,p_points,1) ON CONFLICT(user_id) DO UPDATE SET points=user_points.points+excluded.points,updated_at=now();
 END IF;
END $$;
CREATE FUNCTION public.act_on_caretrack_dose(p_dose uuid,p_action text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.caretrack_doses; p public.caretrack_plans; cfg public.caretrack_reward_settings; v_status text; v_points integer:=0;
BEGIN
 SELECT * INTO d FROM public.caretrack_doses WHERE id=p_dose AND user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND OR d.status<>'pending' THEN RAISE EXCEPTION 'Dose is unavailable or already recorded'; END IF;
 SELECT * INTO p FROM public.caretrack_plans WHERE id=d.plan_id FOR UPDATE;
 IF p.status<>'active' OR d.scheduled_at>now() THEN RAISE EXCEPTION 'This dose is not due'; END IF;
 SELECT * INTO cfg FROM public.caretrack_reward_settings WHERE id=true;
 IF p_action='snooze' THEN
  UPDATE public.caretrack_doses SET snoozed_until=now()+interval '15 minutes' WHERE id=d.id;
  IF p.reminders THEN INSERT INTO public.scheduled_push(user_id,tag,title,body,url,fire_at,repeat_daily) VALUES(auth.uid(),'caretrack:'||d.id,'CareTrack dose reminder','Your dose reminder is ready. Open CareTrack to review it.','/caretrack',now()+interval '15 minutes',false) ON CONFLICT(user_id,tag) DO UPDATE SET fire_at=excluded.fire_at,sent_at=null; END IF;
  RETURN jsonb_build_object('status','snoozed','points',0);
 END IF;
 IF p_action NOT IN ('taken','late','skip') THEN RAISE EXCEPTION 'Invalid dose action'; END IF;
 v_status:=CASE WHEN p_action='skip' THEN 'skipped' WHEN p_action='late' OR now()>d.scheduled_at+make_interval(mins=>cfg.on_time_minutes) THEN 'taken_late' ELSE 'taken_on_time' END;
 UPDATE public.caretrack_doses SET status=v_status,taken_at=CASE WHEN p_action='skip' THEN null ELSE now() END WHERE id=d.id;
 DELETE FROM public.scheduled_push WHERE user_id=auth.uid() AND tag IN ('caretrack:'||d.id,'caretrack-repeat:'||d.id);
 IF v_status='taken_on_time' THEN v_points:=cfg.dose_points; PERFORM public.award_caretrack_reward(auth.uid(),'dose:'||d.id,v_points); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.caretrack_doses WHERE plan_id=p.id AND status='pending') AND EXISTS(SELECT 1 FROM public.caretrack_doses WHERE plan_id=p.id) THEN
  UPDATE public.caretrack_plans SET status='completed' WHERE id=p.id;
  IF NOT EXISTS(SELECT 1 FROM public.caretrack_doses WHERE plan_id=p.id AND status='skipped') THEN PERFORM public.award_caretrack_reward(auth.uid(),'course:'||p.id,cfg.course_points); v_points:=v_points+cfg.course_points; END IF;
 END IF;
 RETURN jsonb_build_object('status',v_status,'points',v_points);
END $$;
CREATE FUNCTION public.set_caretrack_pause(p_plan uuid,p_paused boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.caretrack_plans;
BEGIN
 SELECT * INTO p FROM public.caretrack_plans WHERE id=p_plan FOR UPDATE;
 IF NOT FOUND OR p.status='completed' OR NOT public.is_approved_doctor(auth.uid()) OR p.doctor_id<>auth.uid() THEN RAISE EXCEPTION 'Only the prescribing approved doctor can pause this course'; END IF;
 UPDATE public.caretrack_plans SET status=CASE WHEN p_paused THEN 'paused' ELSE 'active' END WHERE id=p.id;
 IF p_paused THEN DELETE FROM public.scheduled_push WHERE user_id=p.user_id AND tag IN (SELECT 'caretrack:'||id FROM public.caretrack_doses WHERE plan_id=p.id UNION ALL SELECT 'caretrack-repeat:'||id FROM public.caretrack_doses WHERE plan_id=p.id); END IF;
END $$;
REVOKE ALL ON FUNCTION public.my_previous_doctors(),public.share_my_passport(uuid,text[],integer),public.revoke_my_passport(uuid),public.act_on_caretrack_dose(uuid,text),public.set_caretrack_pause(uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_previous_doctors(),public.share_my_passport(uuid,text[],integer),public.revoke_my_passport(uuid),public.act_on_caretrack_dose(uuid,text),public.set_caretrack_pause(uuid,boolean) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.award_caretrack_reward(uuid,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.award_caretrack_reward(uuid,text,integer) TO service_role;

-- Dedicated patient uploads cannot inherit the older facility/doctor file policies.
CREATE TABLE public.passport_documents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),patient_id uuid NOT NULL,uploaded_by uuid NOT NULL,
 file_path text NOT NULL UNIQUE,file_name text NOT NULL,title text NOT NULL,category text NOT NULL CHECK(category IN ('medical','lab')),
 file_size integer NOT NULL,mime_type text NOT NULL,verified boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX passport_documents_patient_idx ON public.passport_documents(patient_id,created_at DESC);
CREATE INDEX passport_documents_uploader_idx ON public.passport_documents(uploaded_by);
GRANT SELECT ON public.passport_documents TO authenticated; GRANT ALL ON public.passport_documents TO service_role;
ALTER TABLE public.passport_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY passport_documents_owner_read ON public.passport_documents FOR SELECT TO authenticated USING(patient_id=(select auth.uid()));
-- The private passport-documents bucket is created separately with the Storage tool.
CREATE POLICY passport_storage_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='passport-documents' AND (storage.foldername(name))[1]=(select auth.uid())::text AND (storage.foldername(name))[2]='passport');
CREATE POLICY passport_storage_select ON storage.objects FOR SELECT TO authenticated USING(bucket_id='passport-documents' AND (storage.foldername(name))[1]=(select auth.uid())::text);
CREATE POLICY passport_storage_delete ON storage.objects FOR DELETE TO authenticated USING(bucket_id='passport-documents' AND (storage.foldername(name))[1]=(select auth.uid())::text);
CREATE TABLE public.caretrack_pauses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),plan_id uuid NOT NULL REFERENCES public.caretrack_plans(id),user_id uuid NOT NULL,
 started_at timestamptz NOT NULL DEFAULT now(),ended_at timestamptz
);
CREATE INDEX caretrack_pauses_user_idx ON public.caretrack_pauses(user_id,started_at DESC);
CREATE INDEX caretrack_pauses_plan_idx ON public.caretrack_pauses(plan_id);
GRANT SELECT ON public.caretrack_pauses TO authenticated;GRANT ALL ON public.caretrack_pauses TO service_role;
ALTER TABLE public.caretrack_pauses ENABLE ROW LEVEL SECURITY;
CREATE POLICY caretrack_pauses_read ON public.caretrack_pauses FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE TABLE public.sosa_voice_requests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX sosa_voice_requests_user_idx ON public.sosa_voice_requests(user_id,created_at DESC);
GRANT ALL ON public.sosa_voice_requests TO service_role;
ALTER TABLE public.sosa_voice_requests ENABLE ROW LEVEL SECURITY;
-- Atomic plan/doses/reminder insertion; only the validating edge service can execute it.
CREATE FUNCTION public.create_caretrack_course(p_user uuid,p_plan jsonb,p_schedule timestamptz[]) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid; d record;
BEGIN
 IF p_user IS NULL OR cardinality(p_schedule) NOT BETWEEN 1 AND 1460 THEN RAISE EXCEPTION 'Invalid course'; END IF;
 INSERT INTO public.caretrack_plans(user_id,doctor_id,prescription_source,prescription_id,medication_index,medicine,dosage,frequency,instructions,course_days,start_date,times,timezone,reminders,remind_again)
 VALUES(p_user,(p_plan->>'doctor_id')::uuid,p_plan->>'prescription_source',(p_plan->>'prescription_id')::uuid,(p_plan->>'medication_index')::integer,p_plan->>'medicine',p_plan->>'dosage',p_plan->>'frequency',p_plan->>'instructions',(p_plan->>'course_days')::integer,(p_plan->>'start_date')::date,ARRAY(SELECT jsonb_array_elements_text(p_plan->'times')),p_plan->>'timezone',(p_plan->>'reminders')::boolean,(p_plan->>'remind_again')::boolean) RETURNING id INTO v_id;
 INSERT INTO public.caretrack_doses(plan_id,user_id,scheduled_at) SELECT v_id,p_user,t FROM unnest(p_schedule) t;
 IF (p_plan->>'reminders')::boolean THEN
  FOR d IN SELECT id,scheduled_at FROM public.caretrack_doses WHERE plan_id=v_id AND scheduled_at>now() LOOP
   INSERT INTO public.scheduled_push(user_id,tag,title,body,url,fire_at,repeat_daily) VALUES(p_user,'caretrack:'||d.id,'CareTrack dose reminder','Your prescribed dose is due. Open CareTrack to review it.','/caretrack',d.scheduled_at,false);
   IF (p_plan->>'remind_again')::boolean THEN INSERT INTO public.scheduled_push(user_id,tag,title,body,url,fire_at,repeat_daily) VALUES(p_user,'caretrack-repeat:'||d.id,'CareTrack gentle reminder','Please review your scheduled dose in CareTrack.','/caretrack',d.scheduled_at+interval '15 minutes',false); END IF;
  END LOOP;
 END IF;
 RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.create_caretrack_course(uuid,jsonb,timestamptz[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_caretrack_course(uuid,jsonb,timestamptz[]) TO service_role;
CREATE OR REPLACE FUNCTION public.set_caretrack_pause(p_plan uuid,p_paused boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.caretrack_plans; v_pause public.caretrack_pauses; v_elapsed interval; d record;
BEGIN
 SELECT * INTO p FROM public.caretrack_plans WHERE id=p_plan FOR UPDATE;
 IF NOT FOUND OR p.status='completed' OR NOT public.is_approved_doctor(auth.uid()) OR p.doctor_id<>auth.uid() THEN RAISE EXCEPTION 'Only the prescribing approved doctor can pause this course'; END IF;
 IF p_paused AND p.status='active' THEN
  INSERT INTO public.caretrack_pauses(plan_id,user_id) VALUES(p.id,p.user_id);
  UPDATE public.caretrack_plans SET status='paused' WHERE id=p.id;
  DELETE FROM public.scheduled_push WHERE user_id=p.user_id AND tag IN(SELECT 'caretrack:'||id FROM public.caretrack_doses WHERE plan_id=p.id UNION ALL SELECT 'caretrack-repeat:'||id FROM public.caretrack_doses WHERE plan_id=p.id);
 ELSIF NOT p_paused AND p.status='paused' THEN
  SELECT * INTO v_pause FROM public.caretrack_pauses WHERE plan_id=p.id AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pause record missing'; END IF;
  v_elapsed:=now()-v_pause.started_at;
  UPDATE public.caretrack_pauses SET ended_at=now() WHERE id=v_pause.id;
  UPDATE public.caretrack_doses SET scheduled_at=scheduled_at+v_elapsed WHERE plan_id=p.id AND status='pending' AND scheduled_at>=v_pause.started_at;
  UPDATE public.caretrack_plans SET status='active' WHERE id=p.id;
  IF p.reminders THEN FOR d IN SELECT id,scheduled_at FROM public.caretrack_doses WHERE plan_id=p.id AND status='pending' AND scheduled_at>now() LOOP
   INSERT INTO public.scheduled_push(user_id,tag,title,body,url,fire_at,repeat_daily) VALUES(p.user_id,'caretrack:'||d.id,'CareTrack dose reminder','Your prescribed dose is due. Open CareTrack to review it.','/caretrack',d.scheduled_at,false) ON CONFLICT(user_id,tag) DO UPDATE SET fire_at=excluded.fire_at,sent_at=null;
  END LOOP; END IF;
 END IF;
END $$;
-- Daily and streak badges are derived from doses, not requested by the browser.
CREATE FUNCTION public.refresh_caretrack_badges() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid();cfg public.caretrack_reward_settings;streak integer:=0;r record;v_today date;v_expected date;v_key text;v_label text;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Please sign in'; END IF;
 PERFORM 1 FROM public.caretrack_plans WHERE user_id=u FOR UPDATE;
 SELECT * INTO cfg FROM public.caretrack_reward_settings WHERE id=true;
 v_today:=(now() AT TIME ZONE coalesce((SELECT timezone FROM public.caretrack_plans WHERE user_id=u ORDER BY created_at DESC LIMIT 1),'UTC'))::date;
 v_expected:=v_today;
 FOR r IN SELECT (d.scheduled_at AT TIME ZONE p.timezone)::date AS day,bool_and(d.status='taken_on_time') AS all_on_time,bool_and(d.status IN ('taken_on_time','taken_late')) AS all_taken
 FROM public.caretrack_doses d JOIN public.caretrack_plans p ON p.id=d.plan_id WHERE d.user_id=u AND d.scheduled_at<=now() GROUP BY (d.scheduled_at AT TIME ZONE p.timezone)::date ORDER BY day DESC LOOP
  IF r.all_taken AND NOT EXISTS(SELECT 1 FROM public.caretrack_doses d JOIN public.caretrack_plans p ON p.id=d.plan_id WHERE d.user_id=u AND (d.scheduled_at AT TIME ZONE p.timezone)::date=r.day AND d.status NOT IN ('taken_on_time','taken_late')) THEN
   v_key:='day:'||r.day;PERFORM public.award_caretrack_reward(u,v_key,0);
   IF NOT EXISTS(SELECT 1 FROM public.user_achievements WHERE user_id=u AND badge_type='caretrack:'||v_key) THEN INSERT INTO public.user_achievements(user_id,badge_type,badge_name,badge_description) VALUES(u,'caretrack:'||v_key,'Daily Care Champion','Recorded every prescribed dose for the day'); END IF;
  END IF;
  IF r.day=v_today AND NOT r.all_on_time THEN v_expected:=v_today-1; CONTINUE; END IF;
  -- Paused days do not break a streak.
  WHILE v_expected>r.day AND EXISTS(SELECT 1 FROM public.caretrack_pauses WHERE user_id=u AND started_at::date<=v_expected AND coalesce(ended_at,now())::date>=v_expected) LOOP v_expected:=v_expected-1; END LOOP;
  IF r.day<>v_expected OR NOT r.all_on_time THEN EXIT; END IF;
  IF EXISTS(SELECT 1 FROM public.caretrack_doses d JOIN public.caretrack_plans p ON p.id=d.plan_id WHERE d.user_id=u AND (d.scheduled_at AT TIME ZONE p.timezone)::date=r.day AND d.status<>'taken_on_time') THEN CONTINUE; END IF;
  streak:=streak+1;v_expected:=v_expected-1;
 END LOOP;
 IF streak>=cfg.short_streak_days THEN v_key:='streak:'||cfg.short_streak_days;v_label:=cfg.short_streak_days||'-day trophy';PERFORM public.award_caretrack_reward(u,v_key,0);IF NOT EXISTS(SELECT 1 FROM public.user_achievements WHERE user_id=u AND badge_type='caretrack:'||v_key) THEN INSERT INTO public.user_achievements(user_id,badge_type,badge_name,badge_description) VALUES(u,'caretrack:'||v_key,v_label,'Consistent on-time prescribed doses');END IF;END IF;
 IF streak>=cfg.long_streak_days THEN v_key:='streak:'||cfg.long_streak_days;v_label:=cfg.long_streak_days||'-day trophy';PERFORM public.award_caretrack_reward(u,v_key,0);IF NOT EXISTS(SELECT 1 FROM public.user_achievements WHERE user_id=u AND badge_type='caretrack:'||v_key) THEN INSERT INTO public.user_achievements(user_id,badge_type,badge_name,badge_description) VALUES(u,'caretrack:'||v_key,v_label,'Consistent on-time prescribed doses');END IF;END IF;
END $$;
REVOKE ALL ON FUNCTION public.refresh_caretrack_badges() FROM PUBLIC,anon;GRANT EXECUTE ON FUNCTION public.refresh_caretrack_badges() TO authenticated,service_role;

-- Doctor follow-up: per-course counts of doses taken on time, late, snoozed, missed and skipped.
-- Only the approved doctor who prescribed a course sees it; no dose times or notes are returned.
CREATE OR REPLACE FUNCTION public.doctor_caretrack_summary(p_patient uuid)
RETURNS TABLE(plan_id uuid,on_time bigint,late bigint,snoozed bigint,missed bigint,skipped bigint,upcoming bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT p.id,
  count(*) FILTER (WHERE d.status='taken_on_time'),
  count(*) FILTER (WHERE d.status='taken_late'),
  count(*) FILTER (WHERE d.status='pending' AND d.scheduled_at<=now() AND d.snoozed_until>now()),
  count(*) FILTER (WHERE d.status='pending' AND d.scheduled_at+make_interval(mins=>cfg.on_time_minutes)<now() AND (d.snoozed_until IS NULL OR d.snoozed_until<=now())),
  count(*) FILTER (WHERE d.status='skipped'),
  count(*) FILTER (WHERE d.status='pending' AND d.scheduled_at>now())
 FROM public.caretrack_plans p
 CROSS JOIN public.caretrack_reward_settings cfg
 LEFT JOIN public.caretrack_doses d ON d.plan_id=p.id
 WHERE p.user_id=p_patient AND p.doctor_id=auth.uid() AND public.is_approved_doctor(auth.uid())
 GROUP BY p.id
$$;
REVOKE ALL ON FUNCTION public.doctor_caretrack_summary(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.doctor_caretrack_summary(uuid) TO authenticated,service_role;
