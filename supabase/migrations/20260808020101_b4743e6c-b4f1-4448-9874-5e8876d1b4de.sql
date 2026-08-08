REVOKE EXECUTE ON FUNCTION public.can_publish_for_school(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.school_education_level(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_publish_for_school(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.school_education_level(uuid) TO authenticated, service_role;