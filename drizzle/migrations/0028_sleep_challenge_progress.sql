CREATE OR REPLACE FUNCTION public.ensure_daily_challenges() RETURNS SETOF user_challenges LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _uid uuid:=auth.uid();
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
 INSERT INTO public.user_challenges(user_id,challenge_type,challenge_name,status,progress,target,started_at)
 SELECT _uid,c.ctype,c.cname,'active',0,c.ctarget,date_trunc('day',now()) FROM (VALUES ('sleep','Get 7 to 9 hours of sleep',7),('water','Drink 8 glasses of water',8),('steps','Walk 10,000 steps',10000),('medication','Take all your medication',1),('meditation','Meditate for 10 minutes',10)) AS c(ctype,cname,ctarget)
 WHERE NOT EXISTS(SELECT 1 FROM public.user_challenges uc WHERE uc.user_id=_uid AND uc.challenge_type=c.ctype AND uc.started_at>=date_trunc('day',now()));
 RETURN QUERY SELECT * FROM public.user_challenges WHERE user_id=_uid AND started_at>=date_trunc('day',now()) ORDER BY challenge_type;
END $$;
CREATE OR REPLACE FUNCTION public.refresh_daily_challenges() RETURNS SETOF user_challenges LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _uid uuid:=auth.uid(); _water numeric; _steps numeric; _med numeric; _medi numeric; _sleep numeric; _meds_total int; _meds_taken int;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
 PERFORM public.ensure_daily_challenges();
 SELECT COUNT(*) FILTER(WHERE status='taken') INTO _water FROM public.hydration_slots WHERE user_id=_uid AND log_date=CURRENT_DATE;
 SELECT coalesce(step_count,0) INTO _steps FROM public.user_steps WHERE user_id=_uid AND date=CURRENT_DATE LIMIT 1;
 _steps:=coalesce(_steps,0);
 SELECT COUNT(*),COUNT(*) FILTER(WHERE status='taken') INTO _meds_total,_meds_taken FROM public.medication_doses WHERE user_id=_uid AND scheduled_at::date=CURRENT_DATE;
 _med:=CASE WHEN _meds_total>0 AND _meds_taken=_meds_total THEN 1 ELSE 0 END;
 SELECT coalesce(SUM(actual_minutes),0) INTO _medi FROM public.meditation_sessions WHERE user_id=_uid AND completed AND started_at::date=CURRENT_DATE;
 SELECT CASE WHEN hours_slept BETWEEN 7 AND 9 THEN 7 ELSE 0 END INTO _sleep FROM public.user_sleep_log WHERE user_id=_uid AND date=CURRENT_DATE LIMIT 1;
 UPDATE public.user_challenges uc SET progress=least(v.val,uc.target),status=CASE WHEN v.val>=uc.target THEN 'completed' ELSE 'active' END,completed_at=CASE WHEN v.val>=uc.target THEN coalesce(uc.completed_at,now()) ELSE NULL END
 FROM(VALUES('water',_water),('steps',_steps),('medication',_med),('meditation',_medi),('sleep',coalesce(_sleep,0))) AS v(ctype,val)
 WHERE uc.user_id=_uid AND uc.challenge_type=v.ctype AND uc.started_at>=date_trunc('day',now()) AND uc.status<>'completed';
 RETURN QUERY SELECT * FROM public.user_challenges WHERE user_id=_uid AND started_at>=date_trunc('day',now()) ORDER BY challenge_type;
END $$;