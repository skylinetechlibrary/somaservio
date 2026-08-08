-- 1. Storage must enforce the same authorization as the database.
DROP POLICY IF EXISTS "Authenticated users can upload library files" ON storage.objects;
CREATE POLICY "Authenticated users can upload library files"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'library-resources'
  AND auth.uid() IS NOT NULL
  AND (auth.uid())::text = (storage.foldername(name))[1]
  AND public.can_upload_content(auth.uid())
);

DROP POLICY IF EXISTS "Authenticated users can upload thumbnails" ON storage.objects;
CREATE POLICY "Authenticated users can upload thumbnails"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'thumbnails'
  AND auth.uid() IS NOT NULL
  AND (auth.uid())::text = (storage.foldername(name))[1]
  AND public.can_upload_content(auth.uid())
);

DROP POLICY IF EXISTS "Users can upload their own video thumbnails" ON storage.objects;
CREATE POLICY "Users can upload their own video thumbnails"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'video-thumbnails'
  AND (auth.uid())::text = (storage.foldername(name))[1]
  AND public.can_upload_content(auth.uid())
);

-- 2. account_type is identity, not a self-service field.
CREATE OR REPLACE FUNCTION public.protect_profile_account_type()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.account_type IS DISTINCT FROM OLD.account_type
     AND auth.uid() IS NOT NULL
     AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    NEW.account_type := OLD.account_type;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_account_type_trg ON public.profiles;
CREATE TRIGGER protect_profile_account_type_trg
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_profile_account_type();