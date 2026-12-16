CREATE OR REPLACE FUNCTION public.sync_doctor_profile_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM set_config('app.role_sync', 'on', true);
  IF NEW.verification_status = 'approved' THEN
    UPDATE public.profiles
       SET role = 'doctor'
     WHERE user_id = NEW.user_id
       AND COALESCE(role, '') <> 'doctor';
  ELSE
    -- An application that is waiting or declined never carries the doctor role.
    UPDATE public.profiles
       SET role = 'patient'
     WHERE user_id = NEW.user_id
       AND role = 'doctor';
  END IF;
  PERFORM set_config('app.role_sync', 'off', true);
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.sync_doctor_profile_role() FROM PUBLIC, anon, authenticated;

-- Bring any existing unapproved applicant in line with the rule.
SELECT set_config('app.role_sync', 'on', true);
UPDATE public.profiles p
   SET role = 'patient'
 WHERE p.role = 'doctor'
   AND NOT EXISTS (
     SELECT 1 FROM public.doctors d
      WHERE d.user_id = p.user_id AND d.verification_status = 'approved'
   )
   AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.user_id AND r.role = 'admin');
SELECT set_config('app.role_sync', 'off', true);