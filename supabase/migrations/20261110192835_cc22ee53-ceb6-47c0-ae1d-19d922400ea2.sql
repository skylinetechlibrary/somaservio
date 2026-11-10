CREATE OR REPLACE FUNCTION public.get_profile_tab_order(p_user_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN jsonb_typeof(u.raw_user_meta_data->'profile_tab_order') = 'array'
      THEN u.raw_user_meta_data->'profile_tab_order'
    ELSE NULL
  END
  FROM auth.users u
  WHERE u.id = p_user_id
$$;
REVOKE ALL ON FUNCTION public.get_profile_tab_order(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_profile_tab_order(uuid) TO anon, authenticated, service_role;
COMMENT ON FUNCTION public.get_profile_tab_order(uuid) IS 'Intentional public read API: returns only the profile owner''s chosen tab order (a list of tab names); no other account fields. Fixed search_path; no writes.';