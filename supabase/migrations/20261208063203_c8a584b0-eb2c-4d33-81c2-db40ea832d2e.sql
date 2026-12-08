CREATE OR REPLACE FUNCTION public.enforce_library_file_ownership()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); bound uuid;
BEGIN
  IF uid IS NULL OR NEW.file_path IS NULL OR NEW.file_path = '' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.file_path IS NOT DISTINCT FROM OLD.file_path THEN RETURN NEW; END IF;
  IF public.has_role(uid, 'admin') THEN RETURN NEW; END IF;
  SELECT owner_id INTO bound FROM public.r2_object_owners
    WHERE bucket = 'library-resources' AND object_path = NEW.file_path;
  IF bound = uid THEN RETURN NEW; END IF;
  IF bound IS NULL AND uid::text = ANY ((string_to_array(NEW.file_path, '/'))[1:3]) THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'You can only attach files you uploaded' USING ERRCODE = '42501';
END $$;
REVOKE EXECUTE ON FUNCTION public.enforce_library_file_ownership() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS enforce_resource_file_ownership ON public.resources;
CREATE TRIGGER enforce_resource_file_ownership BEFORE INSERT OR UPDATE OF file_path ON public.resources
  FOR EACH ROW EXECUTE FUNCTION public.enforce_library_file_ownership();
DROP TRIGGER IF EXISTS enforce_attachment_file_ownership ON public.resource_attachments;
CREATE TRIGGER enforce_attachment_file_ownership BEFORE INSERT OR UPDATE OF file_path ON public.resource_attachments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_library_file_ownership();