CREATE OR REPLACE FUNCTION public.enforce_school_admin_isolation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_row jsonb := to_jsonb(NEW);
  v_uid uuid;
BEGIN
  -- Read user columns via jsonb so tables without auth_user_id (teachers, members, employments) don't error
  v_uid := COALESCE(
    nullif(v_row->>'auth_user_id', '')::uuid,
    nullif(v_row->>'user_id', '')::uuid
  );
  IF v_uid IS NULL THEN RETURN NEW; END IF;

  IF public.is_school_admin_account(v_uid)
     AND NOT public.school_admin_owns_school(v_uid, NEW.school_id) THEN
    RAISE EXCEPTION 'This account is a school administrator of another school and cannot join or be invited by another school';
  END IF;
  RETURN NEW;
END;
$function$;