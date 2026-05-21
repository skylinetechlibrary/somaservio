CREATE OR REPLACE FUNCTION public.enforce_resource_uploader_level()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_level text;
BEGIN
  -- Only enforce for end-user uploads (not admin/back-office writes).
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT education_level INTO v_level
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_level IS NULL THEN
    RAISE EXCEPTION 'Set your education level on your profile before uploading resources';
  END IF;

  -- Always override what the client sent; never trust the frontend value.
  NEW.education_level := v_level;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_resource_uploader_level ON public.resources;
CREATE TRIGGER trg_enforce_resource_uploader_level
BEFORE INSERT OR UPDATE OF education_level ON public.resources
FOR EACH ROW
EXECUTE FUNCTION public.enforce_resource_uploader_level();