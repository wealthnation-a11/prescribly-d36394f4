-- ============ 5. A herbal consultation always starts as pending ============
CREATE OR REPLACE FUNCTION public.guard_herbal_consultation_approval()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'pending' THEN
      RAISE EXCEPTION 'A new herbal consultation starts as pending';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'approved' THEN
    RAISE EXCEPTION 'Only the platform team can approve a herbal consultation';
  END IF;
  RETURN NEW;
END $function$;

-- ============ 6. Wellness points follow the minutes actually recorded ============
CREATE OR REPLACE FUNCTION public.guard_meditation_points()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- The caller cannot claim an arbitrary point value: it is bounded by the minutes actually sat.
  NEW.points_change := GREATEST(
    LEAST(COALESCE(NEW.points_change, 0), COALESCE(NEW.actual_minutes, 0) + 20),
    -10
  );
  RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS trg_guard_meditation_points ON public.meditation_sessions;
CREATE TRIGGER trg_guard_meditation_points BEFORE INSERT OR UPDATE ON public.meditation_sessions
  FOR EACH ROW EXECUTE FUNCTION public.guard_meditation_points();
