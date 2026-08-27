REVOKE ALL ON FUNCTION public.ensure_curriculum_level_is_visible() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ensure_curriculum_level_is_visible() FROM anon;
REVOKE ALL ON FUNCTION public.ensure_curriculum_level_is_visible() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_curriculum_level_is_visible() TO service_role;