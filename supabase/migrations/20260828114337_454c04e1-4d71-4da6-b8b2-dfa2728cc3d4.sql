ALTER TABLE public.school_resources
  ADD COLUMN IF NOT EXISTS preview_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS share_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS thumbnail_path text,
  ADD COLUMN IF NOT EXISTS file_type text,
  ADD COLUMN IF NOT EXISTS paper_category text,
  ADD COLUMN IF NOT EXISTS uploaded_by uuid;

CREATE OR REPLACE FUNCTION public.increment_school_resource_stat(_resource_id uuid, _stat text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_count integer;
BEGIN
  IF _stat NOT IN ('preview', 'share', 'download') THEN
    RAISE EXCEPTION 'Invalid stat type';
  END IF;

  IF _stat = 'preview' THEN
    UPDATE public.school_resources
      SET preview_count = COALESCE(preview_count, 0) + 1
      WHERE id = _resource_id AND is_public = true
      RETURNING preview_count INTO new_count;
  ELSIF _stat = 'share' THEN
    UPDATE public.school_resources
      SET share_count = COALESCE(share_count, 0) + 1
      WHERE id = _resource_id AND is_public = true
      RETURNING share_count INTO new_count;
  ELSE
    UPDATE public.school_resources
      SET download_count = COALESCE(download_count, 0) + 1
      WHERE id = _resource_id AND is_public = true
      RETURNING download_count INTO new_count;
  END IF;

  RETURN COALESCE(new_count, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_school_resource_stat(uuid, text) TO anon, authenticated;