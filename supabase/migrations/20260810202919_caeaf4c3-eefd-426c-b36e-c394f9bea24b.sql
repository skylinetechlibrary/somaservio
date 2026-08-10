
DROP FUNCTION IF EXISTS public.get_invitation_by_token(text);

CREATE OR REPLACE FUNCTION public.get_invitation_by_token(_token text)
 RETURNS TABLE(invitation_id uuid, status text, expires_at timestamp with time zone, email text, first_name text, last_name text, role text, role_title text, department text, subjects jsonb, school_id uuid, school_name text, school_logo_url text, school_district text, invited_by_name text, account_role text, education_level text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT i.id,
         CASE WHEN i.status = 'pending' AND i.expires_at < now() THEN 'expired' ELSE i.status END,
         i.expires_at, i.email, i.first_name, i.last_name, i.role,
         i.metadata->>'role_title', i.metadata->>'department', i.metadata->'subjects',
         s.id, s.name, s.logo_url, s.district,
         nullif(trim(coalesce(p.first_name,'')||' '||coalesce(p.last_name,'')), ''),
         CASE WHEN i.role = 'learner' THEN 'learner' ELSE 'teacher' END,
         COALESCE(p.education_level, s.education_level)
  FROM public.organization_invitations i
  JOIN public.schools s ON s.id = i.org_id AND i.org_type = 'school'
  LEFT JOIN public.profiles p ON p.id = i.invited_by
  WHERE i.token = _token
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.protect_profile_account_type()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.account_type IS DISTINCT FROM OLD.account_type
     AND coalesce(current_setting('app.invite_apply', true), '') <> 'on'
     AND auth.uid() IS NOT NULL
     AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    NEW.account_type := OLD.account_type;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.apply_invitation_identity(_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  inv public.organization_invitations%ROWTYPE;
  v_uid uuid := auth.uid();
  v_level text;
  v_role text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'You must be signed in'; END IF;
  SELECT * INTO inv FROM public.organization_invitations WHERE token = _token;
  IF inv.id IS NULL THEN RAISE EXCEPTION 'Invitation not found'; END IF;
  IF inv.expires_at < now() THEN RAISE EXCEPTION 'This invitation has expired'; END IF;

  v_role := CASE WHEN inv.role = 'learner' THEN 'learner' ELSE 'teacher' END;

  SELECT COALESCE(p.education_level, s.education_level) INTO v_level
    FROM public.schools s
    LEFT JOIN public.profiles p ON p.id = inv.invited_by
   WHERE s.id = inv.org_id;

  PERFORM set_config('app.invite_apply', 'on', true);
  UPDATE public.profiles
     SET education_level = COALESCE(education_level, v_level),
         account_type = CASE WHEN account_type IS NULL OR account_type IN ('other','') THEN v_role ELSE account_type END,
         updated_at = now()
   WHERE id = v_uid;
  PERFORM set_config('app.invite_apply', 'off', true);

  RETURN jsonb_build_object('account_type', v_role, 'education_level', v_level);
END;
$function$;

GRANT EXECUTE ON FUNCTION public.apply_invitation_identity(text) TO authenticated;
