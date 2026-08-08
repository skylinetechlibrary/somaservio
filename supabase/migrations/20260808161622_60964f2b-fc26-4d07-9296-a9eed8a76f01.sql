ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS account_type text;

COMMENT ON COLUMN public.profiles.account_type IS 'Normal SOMA signup role: teacher | learner | creator | other. School owners are handled separately via the school_admin role.';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_first_name TEXT;
  v_last_name TEXT;
  v_avatar TEXT;
  v_full_name TEXT;
  v_name_parts TEXT[];
  v_account_type TEXT;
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

  -- Only accept known normal signup roles; anything else falls back to NULL.
  v_account_type := lower(NULLIF(NEW.raw_user_meta_data->>'account_type', ''));
  IF v_account_type NOT IN ('teacher', 'learner', 'creator', 'other') THEN
    v_account_type := NULL;
  END IF;

  INSERT INTO public.profiles (id, first_name, last_name, email, avatar_url, account_type)
  VALUES (NEW.id, COALESCE(v_first_name, ''), COALESCE(v_last_name, ''), NEW.email, v_avatar, v_account_type)
  ON CONFLICT (id) DO UPDATE SET
    first_name = CASE WHEN COALESCE(public.profiles.first_name,'') = '' THEN EXCLUDED.first_name ELSE public.profiles.first_name END,
    last_name  = CASE WHEN COALESCE(public.profiles.last_name,'')  = '' THEN EXCLUDED.last_name  ELSE public.profiles.last_name END,
    email      = COALESCE(public.profiles.email, EXCLUDED.email),
    avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url),
    account_type = COALESCE(public.profiles.account_type, EXCLUDED.account_type);

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user'::app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  -- School-owner accounts come ONLY from the separate Register School workflow.
  IF NEW.raw_user_meta_data->>'account_type' = 'school_owner' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'school_admin'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;