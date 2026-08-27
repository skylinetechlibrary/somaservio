ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS share_count integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.increment_school_share(_school_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_count integer;
BEGIN
  UPDATE public.schools
     SET share_count = COALESCE(share_count, 0) + 1
   WHERE id = _school_id AND is_active = true
   RETURNING share_count INTO new_count;
  RETURN COALESCE(new_count, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_school_share(uuid) TO anon, authenticated;