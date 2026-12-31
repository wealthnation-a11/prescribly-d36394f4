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
