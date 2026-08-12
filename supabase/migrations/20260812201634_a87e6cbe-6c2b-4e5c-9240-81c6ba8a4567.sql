-- Teachers may edit school content they uploaded, but may NOT delete it.
DROP POLICY IF EXISTS "School resources deletable by school managers only" ON public.resources;
CREATE POLICY "School resources deletable by school managers only"
ON public.resources AS RESTRICTIVE FOR DELETE TO authenticated
USING (
  published_school_id IS NULL
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR public.can_manage_school(published_school_id)
);

DROP POLICY IF EXISTS "School videos deletable by school managers only" ON public.videos;
CREATE POLICY "School videos deletable by school managers only"
ON public.videos AS RESTRICTIVE FOR DELETE TO authenticated
USING (
  COALESCE(school_id, published_school_id) IS NULL
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR public.can_manage_school(COALESCE(school_id, published_school_id))
);

-- Videos are soft-deleted via the `deleted` flag: guard that too.
CREATE OR REPLACE FUNCTION public.guard_school_video_soft_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sid uuid := COALESCE(NEW.school_id, NEW.published_school_id);
BEGIN
  IF sid IS NOT NULL
     AND COALESCE(NEW.deleted, false) = true
     AND COALESCE(OLD.deleted, false) = false
     AND NOT public.has_role(auth.uid(), 'admin'::app_role)
     AND NOT public.can_manage_school(sid) THEN
    RAISE EXCEPTION 'Only school administrators can delete school-owned videos';
  END IF;

  -- Content ownership context can never be reassigned by an update.
  IF (NEW.school_id IS DISTINCT FROM OLD.school_id
      OR NEW.published_school_id IS DISTINCT FROM OLD.published_school_id)
     AND NOT public.has_role(auth.uid(), 'admin'::app_role)
     AND NOT public.can_manage_school(COALESCE(OLD.school_id, OLD.published_school_id, NEW.school_id, NEW.published_school_id)) THEN
    RAISE EXCEPTION 'School ownership of a video cannot be changed';
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_guard_school_video_soft_delete ON public.videos;
CREATE TRIGGER trg_guard_school_video_soft_delete
  BEFORE UPDATE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.guard_school_video_soft_delete();

CREATE OR REPLACE FUNCTION public.guard_school_resource_ownership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.published_school_id IS DISTINCT FROM OLD.published_school_id
     AND NOT public.has_role(auth.uid(), 'admin'::app_role)
     AND NOT public.can_manage_school(COALESCE(OLD.published_school_id, NEW.published_school_id)) THEN
    RAISE EXCEPTION 'School ownership of a resource cannot be changed';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_guard_school_resource_ownership ON public.resources;
CREATE TRIGGER trg_guard_school_resource_ownership
  BEFORE UPDATE ON public.resources
  FOR EACH ROW EXECUTE FUNCTION public.guard_school_resource_ownership();