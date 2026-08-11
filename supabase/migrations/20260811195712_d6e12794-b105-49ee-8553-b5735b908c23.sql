CREATE OR REPLACE FUNCTION public.claim_signup_identity(_account_type text, _education_level text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_type text := lower(nullif(trim(_account_type), ''));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF v_type IS NOT NULL AND v_type NOT IN ('teacher','learner','creator','other') THEN
    RAISE EXCEPTION 'Invalid account type';
  END IF;

  PERFORM set_config('app.invite_apply', 'on', true);

  UPDATE public.profiles
  SET account_type = COALESCE(account_type, v_type),
      education_level = COALESCE(education_level, nullif(trim(_education_level), ''))
  WHERE id = v_uid;

  PERFORM set_config('app.invite_apply', 'off', true);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_signup_identity(text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.claim_signup_identity(text, text) TO authenticated;