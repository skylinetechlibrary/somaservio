CREATE OR REPLACE FUNCTION public.get_resource_save_counts(_ids uuid[])
RETURNS TABLE(resource_id uuid, save_count integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.resource_id, count(*)::integer
  FROM public.saved_resources s
  WHERE s.resource_id = ANY ((_ids)[1:200])
  GROUP BY s.resource_id
$$;

REVOKE ALL ON FUNCTION public.get_resource_save_counts(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_resource_save_counts(uuid[]) TO authenticated, service_role;