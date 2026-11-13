CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated, service_role;

ALTER FUNCTION public.school_is_listed(uuid) SET SCHEMA private;
ALTER FUNCTION public.is_school_insider(uuid) SET SCHEMA private;

REVOKE ALL ON FUNCTION private.school_is_listed(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_school_insider(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.school_is_listed(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_school_insider(uuid) TO anon, authenticated, service_role;