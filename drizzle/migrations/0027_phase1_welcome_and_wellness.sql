CREATE TABLE public.onboarding_emails (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, kind text NOT NULL, first_name text NOT NULL DEFAULT '', organization text NOT NULL DEFAULT '', referral_code text NOT NULL DEFAULT '', queued_at timestamptz NOT NULL DEFAULT now(), claimed_at timestamptz, sent_at timestamptz, attempts integer NOT NULL DEFAULT 0, UNIQUE(user_id,kind));
GRANT ALL ON public.onboarding_emails TO service_role;
REVOKE ALL ON public.onboarding_emails FROM anon, authenticated;
ALTER TABLE public.onboarding_emails ENABLE ROW LEVEL SECURITY;
CREATE INDEX onboarding_emails_due_idx ON public.onboarding_emails(queued_at) WHERE sent_at IS NULL;
CREATE FUNCTION public.queue_onboarding_email() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid; k text; org text := ''; code text := ''; fname text;
BEGIN
 CASE TG_TABLE_NAME
 WHEN 'doctors' THEN uid:=NEW.user_id; k:='doctor';
 WHEN 'pharmacies' THEN uid:=NEW.owner_user_id; k:='pharmacy'; org:=NEW.name;
 WHEN 'laboratories' THEN uid:=NEW.owner_user_id; k:='laboratory'; org:=NEW.name;
 WHEN 'logistics_companies' THEN uid:=NEW.owner_user_id; k:='logistics'; org:=NEW.name;
 WHEN 'hospital_registrations' THEN uid:=NEW.user_id; k:='hospital'; org:=NEW.hospital_name;
 WHEN 'ambassador_enrollments' THEN uid:=NEW.user_id; k:='ambassador'; code:=NEW.referral_code;
 ELSE RETURN NEW;
 END CASE;
 IF uid IS NULL THEN RETURN NEW; END IF;
 SELECT first_name INTO fname FROM public.profiles WHERE user_id=uid;
 INSERT INTO public.onboarding_emails(user_id,kind,first_name,organization,referral_code) VALUES(uid,k,coalesce(fname,''),coalesce(org,''),code) ON CONFLICT(user_id,kind) DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.queue_onboarding_email() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER queue_doctor_welcome AFTER INSERT ON public.doctors FOR EACH ROW EXECUTE FUNCTION public.queue_onboarding_email();
CREATE TRIGGER queue_pharmacy_welcome AFTER INSERT ON public.pharmacies FOR EACH ROW EXECUTE FUNCTION public.queue_onboarding_email();
CREATE TRIGGER queue_laboratory_welcome AFTER INSERT ON public.laboratories FOR EACH ROW EXECUTE FUNCTION public.queue_onboarding_email();
CREATE TRIGGER queue_logistics_welcome AFTER INSERT ON public.logistics_companies FOR EACH ROW EXECUTE FUNCTION public.queue_onboarding_email();
CREATE TRIGGER queue_hospital_welcome AFTER INSERT ON public.hospital_registrations FOR EACH ROW EXECUTE FUNCTION public.queue_onboarding_email();
CREATE TRIGGER queue_ambassador_welcome AFTER INSERT ON public.ambassador_enrollments FOR EACH ROW EXECUTE FUNCTION public.queue_onboarding_email();
CREATE FUNCTION public.claim_onboarding_emails(p_user_id uuid DEFAULT NULL,p_limit integer DEFAULT 20) RETURNS TABLE(id uuid,email text,kind text,first_name text,organization text,referral_code text) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 RETURN QUERY WITH due AS (SELECT q.id FROM public.onboarding_emails q JOIN auth.users u ON u.id=q.user_id WHERE q.sent_at IS NULL AND q.attempts<5 AND u.email_confirmed_at IS NOT NULL AND (p_user_id IS NULL OR q.user_id=p_user_id) AND (q.claimed_at IS NULL OR q.claimed_at<now()-interval '15 minutes') ORDER BY q.queued_at,q.id LIMIT greatest(1,least(p_limit,50)) FOR UPDATE OF q SKIP LOCKED), updated AS (UPDATE public.onboarding_emails q SET claimed_at=now(),attempts=q.attempts+1 FROM due WHERE q.id=due.id RETURNING q.*) SELECT q.id,u.email::text,q.kind,q.first_name,q.organization,q.referral_code FROM updated q JOIN auth.users u ON u.id=q.user_id;
END $$;
REVOKE ALL ON FUNCTION public.claim_onboarding_emails(uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_onboarding_emails(uuid,integer) TO service_role;
CREATE OR REPLACE FUNCTION public.claim_due_welcome_emails(p_delay_minutes integer,p_limit integer DEFAULT 20) RETURNS TABLE(user_id uuid,email text,first_name text) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 RETURN QUERY WITH due AS (
 SELECT w.user_id AS uid FROM public.welcome_emails w JOIN auth.users u ON u.id=w.user_id JOIN public.profiles p ON p.user_id=w.user_id
 WHERE w.sent_at IS NULL AND w.attempts<5 AND (w.claimed_at IS NULL OR w.claimed_at<now()-interval '15 minutes') AND u.email_confirmed_at IS NOT NULL
 AND greatest(w.queued_at,u.email_confirmed_at)+make_interval(mins=>greatest(p_delay_minutes,5))<=now()
 AND coalesce(p.role,'user') IN ('user','patient')
 AND coalesce(u.raw_user_meta_data->>'role','user') IN ('user','patient')
 AND coalesce(u.raw_user_meta_data->>'account_type','patient')='patient'
 AND NOT EXISTS(SELECT 1 FROM public.doctors d WHERE d.user_id=w.user_id)
 AND NOT EXISTS(SELECT 1 FROM public.pharmacies x WHERE x.owner_user_id=w.user_id)
 AND NOT EXISTS(SELECT 1 FROM public.laboratories x WHERE x.owner_user_id=w.user_id)
 AND NOT EXISTS(SELECT 1 FROM public.logistics_companies x WHERE x.owner_user_id=w.user_id)
 AND NOT EXISTS(SELECT 1 FROM public.hospital_registrations x WHERE x.user_id=w.user_id)
 AND NOT EXISTS(SELECT 1 FROM public.facilities x WHERE x.admin_user_id=w.user_id)
 AND NOT EXISTS(SELECT 1 FROM public.ambassador_enrollments x WHERE x.user_id=w.user_id)
 ORDER BY w.queued_at LIMIT greatest(1,least(p_limit,50)) FOR UPDATE OF w SKIP LOCKED
 ), upd AS(UPDATE public.welcome_emails w SET claimed_at=now(),attempts=w.attempts+1 FROM due d WHERE w.user_id=d.uid RETURNING w.user_id AS uid,w.first_name AS fname)
 SELECT upd.uid,u.email::text,upd.fname FROM upd JOIN auth.users u ON u.id=upd.uid;
END $$;
CREATE TABLE public.sleep_preferences (user_id uuid PRIMARY KEY,bedtime time NOT NULL DEFAULT '22:30',wake_time time NOT NULL DEFAULT '06:30');
GRANT SELECT,INSERT,UPDATE,DELETE ON public.sleep_preferences TO authenticated;
GRANT ALL ON public.sleep_preferences TO service_role;
ALTER TABLE public.sleep_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY sleep_preferences_select ON public.sleep_preferences FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY sleep_preferences_insert ON public.sleep_preferences FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY sleep_preferences_update ON public.sleep_preferences FOR UPDATE TO authenticated USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY sleep_preferences_delete ON public.sleep_preferences FOR DELETE TO authenticated USING(user_id=(select auth.uid()));
CREATE FUNCTION public.record_steps(p_delta integer,p_goal integer,p_date date) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); total integer;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to save steps'; END IF;
 IF p_delta IS NULL OR p_delta<0 OR p_delta>60000 OR p_goal IS NULL OR p_goal<1000 OR p_goal>60000 THEN RAISE EXCEPTION 'Invalid step count or goal'; END IF;
 IF p_date IS NULL OR p_date<CURRENT_DATE-1 OR p_date>CURRENT_DATE+1 THEN RAISE EXCEPTION 'Invalid walking date'; END IF;
 INSERT INTO public.user_steps(user_id,date,step_count,goal,goal_reached) VALUES(uid,p_date,p_delta,p_goal,p_delta>=p_goal)
 ON CONFLICT(user_id,date) DO UPDATE SET step_count=least(60000,public.user_steps.step_count+excluded.step_count),goal=p_goal,goal_reached=least(60000,public.user_steps.step_count+excluded.step_count)>=p_goal RETURNING step_count INTO total;
 RETURN total;
END $$;
REVOKE ALL ON FUNCTION public.record_steps(integer,integer,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_steps(integer,integer,date) TO authenticated,service_role;