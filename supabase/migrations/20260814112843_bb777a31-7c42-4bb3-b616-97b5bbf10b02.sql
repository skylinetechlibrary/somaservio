CREATE OR REPLACE FUNCTION public.school_admin_user_ids(_school_id uuid)
RETURNS TABLE(user_id uuid)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.can_manage_school(_school_id) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT s.owner_id AS user_id
  FROM public.schools s
  WHERE s.id = _school_id AND s.owner_id IS NOT NULL
  UNION
  SELECT sa.user_id
  FROM public.school_administrators sa
  WHERE sa.school_id = _school_id AND sa.user_id IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.school_admin_user_ids(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.school_admin_user_ids(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_admin_user_ids(uuid) TO service_role;