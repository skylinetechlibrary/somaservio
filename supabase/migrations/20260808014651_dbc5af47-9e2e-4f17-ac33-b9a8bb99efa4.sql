
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Grant school_admin on signup when the account was created through the
-- "Register School" pathway (metadata flag set by the client).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_first_name TEXT;
  v_last_name TEXT;
  v_avatar TEXT;
  v_full_name TEXT;
  v_name_parts TEXT[];
BEGIN
  v_first_name := COALESCE(NULLIF(NEW.raw_user_meta_data->>'first_name', ''), NULLIF(NEW.raw_user_meta_data->>'given_name', ''));
  v_last_name  := COALESCE(NULLIF(NEW.raw_user_meta_data->>'last_name', ''),  NULLIF(NEW.raw_user_meta_data->>'family_name', ''));
  v_full_name  := COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''),  NULLIF(NEW.raw_user_meta_data->>'name', ''));
  v_avatar     := COALESCE(NULLIF(NEW.raw_user_meta_data->>'avatar_url', ''), NULLIF(NEW.raw_user_meta_data->>'picture', ''));

  IF (v_first_name IS NULL OR v_last_name IS NULL) AND v_full_name IS NOT NULL THEN
    v_name_parts := regexp_split_to_array(trim(v_full_name), '\s+');
    IF v_first_name IS NULL THEN
      v_first_name := v_name_parts[1];
    END IF;
    IF v_last_name IS NULL AND array_length(v_name_parts, 1) > 1 THEN
      v_last_name := array_to_string(v_name_parts[2:array_length(v_name_parts,1)], ' ');
    END IF;
  END IF;

  INSERT INTO public.profiles (id, first_name, last_name, email, avatar_url)
  VALUES (NEW.id, COALESCE(v_first_name, ''), COALESCE(v_last_name, ''), NEW.email, v_avatar)
  ON CONFLICT (id) DO UPDATE SET
    first_name = CASE WHEN COALESCE(public.profiles.first_name,'') = '' THEN EXCLUDED.first_name ELSE public.profiles.first_name END,
    last_name  = CASE WHEN COALESCE(public.profiles.last_name,'')  = '' THEN EXCLUDED.last_name  ELSE public.profiles.last_name END,
    email      = COALESCE(public.profiles.email, EXCLUDED.email),
    avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url);

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user'::app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  IF NEW.raw_user_meta_data->>'account_type' = 'school_owner' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'school_admin'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$function$;

-- Used by the Register School pathway (notably Google OAuth, where signup
-- metadata cannot be supplied) to flag the account as a school-owner account.
-- It only grants the ability to SUBMIT a school for review; every school still
-- requires admin approval before any dashboard access is granted.
CREATE OR REPLACE FUNCTION public.claim_school_admin_role()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;
  INSERT INTO public.user_roles (user_id, role)
  VALUES (auth.uid(), 'school_admin'::app_role)
  ON CONFLICT (user_id, role) DO NOTHING;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_school_admin_role() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_school_admin_role() TO authenticated;

-- Authoritative server-side check for School Dashboard access:
-- authenticated + owner/administrator membership + active membership + approved school.
CREATE OR REPLACE FUNCTION public.can_manage_school(_school_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.school_members m
    JOIN public.schools s ON s.id = m.school_id
    WHERE m.school_id = _school_id
      AND m.user_id = auth.uid()
      AND m.role IN ('owner', 'administrator')
      AND m.status = 'active'
      AND s.status = 'approved'
  ) OR public.has_role(auth.uid(), 'admin');
$$;

REVOKE ALL ON FUNCTION public.can_manage_school(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_school(uuid) TO authenticated;
