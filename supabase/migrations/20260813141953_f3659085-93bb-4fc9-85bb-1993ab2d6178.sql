ALTER TABLE public.resources
  ADD COLUMN IF NOT EXISTS public_library boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS school_class_ids uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS streams text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_free boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS price numeric NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS resources_public_library_idx ON public.resources (public_library);
CREATE INDEX IF NOT EXISTS resources_school_class_ids_idx ON public.resources USING gin (school_class_ids);

CREATE OR REPLACE FUNCTION public.enforce_resource_school_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.published_school_id IS NULL THEN
    -- Personal content never carries school distribution and always lives in the library.
    NEW.school_class_ids := '{}'::uuid[];
    NEW.streams := '{}'::text[];
    NEW.public_library := true;
  ELSE
    IF NEW.school_class_ids IS NULL THEN
      NEW.school_class_ids := '{}'::uuid[];
    END IF;
    IF NEW.streams IS NULL THEN
      NEW.streams := '{}'::text[];
    END IF;
    IF EXISTS (
      SELECT 1 FROM unnest(NEW.school_class_ids) AS cid
      WHERE NOT EXISTS (
        SELECT 1 FROM public.school_classes sc
        WHERE sc.id = cid AND sc.school_id = NEW.published_school_id
      )
    ) THEN
      RAISE EXCEPTION 'Selected class does not belong to the chosen school';
    END IF;
  END IF;

  IF COALESCE(NEW.is_free, true) THEN
    NEW.price := 0;
  ELSIF COALESCE(NEW.price, 0) < 0 THEN
    NEW.price := 0;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_resource_school_scope ON public.resources;
CREATE TRIGGER trg_enforce_resource_school_scope
BEFORE INSERT OR UPDATE ON public.resources
FOR EACH ROW EXECUTE FUNCTION public.enforce_resource_school_scope();

DROP POLICY IF EXISTS "Non library school resources stay inside the school" ON public.resources;
CREATE POLICY "Non library school resources stay inside the school"
ON public.resources
AS RESTRICTIVE
FOR SELECT
USING (
  public_library
  OR published_school_id IS NULL
  OR auth.uid() = uploader_id
  OR auth.uid() = uploaded_by_user_id
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR public.is_school_member(auth.uid(), published_school_id)
);