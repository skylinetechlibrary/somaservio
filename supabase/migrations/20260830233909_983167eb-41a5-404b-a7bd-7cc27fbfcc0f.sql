ALTER TABLE public.anthems ADD COLUMN IF NOT EXISTS shares_count integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.increment_anthem_stat(_anthem_id uuid, _stat text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _stat = 'view' THEN
    UPDATE public.anthems SET views = COALESCE(views,0) + 1 WHERE id = _anthem_id;
  ELSIF _stat = 'share' THEN
    UPDATE public.anthems SET shares_count = COALESCE(shares_count,0) + 1 WHERE id = _anthem_id;
  ELSIF _stat = 'download' THEN
    UPDATE public.anthems SET downloads_count = COALESCE(downloads_count,0) + 1 WHERE id = _anthem_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_anthem_stat(uuid, text) TO anon, authenticated;