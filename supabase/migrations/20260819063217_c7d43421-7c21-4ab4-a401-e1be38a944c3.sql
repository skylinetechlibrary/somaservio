
-- 1. Country status helpers -------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_country_active(_country_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT c.is_active FROM public.countries c WHERE c.id = _country_id), true);
$$;

CREATE OR REPLACE FUNCTION public.my_country_blocked()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN false
    WHEN public.has_role(auth.uid(), 'admin'::app_role) THEN false
    ELSE EXISTS (
      SELECT 1 FROM public.profiles p
      JOIN public.countries c ON c.id = p.country_id
      WHERE p.id = auth.uid() AND c.is_active = false
    )
  END;
$$;

GRANT EXECUTE ON FUNCTION public.is_country_active(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_country_blocked() TO anon, authenticated;

-- 2. Backend enforcement: block content for users of inactive countries -----
DROP POLICY IF EXISTS resources_country_active ON public.resources;
CREATE POLICY resources_country_active ON public.resources
AS RESTRICTIVE FOR SELECT
USING (NOT public.my_country_blocked());

DROP POLICY IF EXISTS videos_country_active ON public.videos;
CREATE POLICY videos_country_active ON public.videos
AS RESTRICTIVE FOR SELECT
USING (NOT public.my_country_blocked());

-- 3. Reject signup / profile assignment to an inactive country --------------
CREATE OR REPLACE FUNCTION public.enforce_active_country_on_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.country_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.country_id IS DISTINCT FROM OLD.country_id)
     AND NOT public.is_country_active(NEW.country_id)
     AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'SOMA KONNECT is currently unavailable in this country.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_active_country_on_profile ON public.profiles;
CREATE TRIGGER enforce_active_country_on_profile
BEFORE INSERT OR UPDATE OF country_id ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_active_country_on_profile();

-- 4. Safe archive-or-delete for taxonomy records ----------------------------
CREATE OR REPLACE FUNCTION public.admin_taxonomy_remove(_entity text, _id text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE used boolean := false;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF _entity = 'country' THEN
    SELECT EXISTS (SELECT 1 FROM public.profiles WHERE country_id = _id::uuid)
        OR EXISTS (SELECT 1 FROM public.schools WHERE country_id = _id::uuid)
        OR EXISTS (SELECT 1 FROM public.resources WHERE country_id = _id::uuid)
        OR EXISTS (SELECT 1 FROM public.videos WHERE country_id = _id::uuid)
        OR EXISTS (SELECT 1 FROM public.curricula WHERE country_id = _id::uuid)
      INTO used;
    IF used THEN
      UPDATE public.countries SET is_active = false, updated_at = now() WHERE id = _id::uuid;
      RETURN 'archived';
    END IF;
    DELETE FROM public.countries WHERE id = _id::uuid;
    RETURN 'deleted';

  ELSIF _entity = 'education_level' THEN
    SELECT EXISTS (SELECT 1 FROM public.profiles WHERE education_level = _id)
        OR EXISTS (SELECT 1 FROM public.schools WHERE education_level = _id)
        OR EXISTS (SELECT 1 FROM public.resources WHERE education_level = _id)
        OR EXISTS (SELECT 1 FROM public.curriculum_classes WHERE education_level = _id)
      INTO used;
    IF used THEN
      UPDATE public.education_levels SET is_active = false WHERE id = _id;
      UPDATE public.country_education_levels SET is_active = false, updated_at = now() WHERE education_level = _id;
      RETURN 'archived';
    END IF;
    DELETE FROM public.country_education_levels WHERE education_level = _id;
    DELETE FROM public.curriculum_education_levels WHERE education_level = _id;
    DELETE FROM public.education_levels WHERE id = _id;
    RETURN 'deleted';

  ELSIF _entity = 'curriculum' THEN
    SELECT EXISTS (SELECT 1 FROM public.profiles WHERE curriculum_id = _id::uuid)
        OR EXISTS (SELECT 1 FROM public.resources WHERE curriculum_id = _id::uuid)
        OR EXISTS (SELECT 1 FROM public.videos WHERE curriculum_id = _id::uuid)
        OR EXISTS (SELECT 1 FROM public.school_curricula WHERE curriculum_id = _id::uuid)
        OR EXISTS (SELECT 1 FROM public.school_classes WHERE curriculum_id = _id::uuid)
        OR EXISTS (SELECT 1 FROM public.school_subjects WHERE curriculum_id = _id::uuid)
        OR EXISTS (SELECT 1 FROM public.school_learners WHERE curriculum_id = _id::uuid)
      INTO used;
    IF used THEN
      UPDATE public.curricula SET is_active = false, updated_at = now() WHERE id = _id::uuid;
      RETURN 'archived';
    END IF;
    DELETE FROM public.curriculum_subjects WHERE curriculum_id = _id::uuid;
    DELETE FROM public.curriculum_classes WHERE curriculum_id = _id::uuid;
    DELETE FROM public.curriculum_education_levels WHERE curriculum_id = _id::uuid;
    DELETE FROM public.curriculum_defaults WHERE curriculum_id = _id::uuid;
    DELETE FROM public.curricula WHERE id = _id::uuid;
    RETURN 'deleted';

  ELSIF _entity = 'class' THEN
    SELECT EXISTS (SELECT 1 FROM public.resources WHERE curriculum_class_id = _id::uuid)
        OR EXISTS (SELECT 1 FROM public.videos WHERE curriculum_class_id = _id::uuid)
        OR EXISTS (SELECT 1 FROM public.school_classes WHERE curriculum_class_id = _id::uuid)
      INTO used;
    IF used THEN
      UPDATE public.curriculum_classes SET is_active = false, updated_at = now() WHERE id = _id::uuid;
      RETURN 'archived';
    END IF;
    DELETE FROM public.curriculum_subjects WHERE curriculum_class_id = _id::uuid;
    DELETE FROM public.curriculum_classes WHERE id = _id::uuid;
    RETURN 'deleted';

  ELSIF _entity = 'subject' THEN
    UPDATE public.curriculum_subjects SET is_active = false, updated_at = now() WHERE id = _id::uuid;
    DELETE FROM public.curriculum_subjects WHERE id = _id::uuid AND is_active = false;
    RETURN 'deleted';
  END IF;

  RAISE EXCEPTION 'Unknown entity %', _entity;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_taxonomy_remove(text, text) TO authenticated;
