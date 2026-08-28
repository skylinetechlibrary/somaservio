ALTER TABLE public.resources ADD COLUMN IF NOT EXISTS share_count integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.increment_resource_share(resource_uuid uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.resources SET share_count = COALESCE(share_count, 0) + 1 WHERE id = resource_uuid;
$$;

GRANT EXECUTE ON FUNCTION public.increment_resource_share(uuid) TO anon, authenticated;