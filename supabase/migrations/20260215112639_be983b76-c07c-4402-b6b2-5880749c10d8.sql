
CREATE OR REPLACE FUNCTION public.increment_preview_count(resource_uuid uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.resources
  SET preview_count = COALESCE(preview_count, 0) + 1
  WHERE id = resource_uuid;
$$;
