
-- Backfill missing profile education_level from learner's school
UPDATE public.profiles p
SET education_level = COALESCE(p.education_level, s.education_level)
FROM public.school_learners sl
JOIN public.schools s ON s.id = sl.school_id
WHERE sl.auth_user_id = p.id
  AND p.education_level IS NULL
  AND s.education_level IS NOT NULL;

-- Same for teachers
UPDATE public.profiles p
SET education_level = COALESCE(p.education_level, s.education_level)
FROM public.school_teachers st
JOIN public.schools s ON s.id = st.school_id
WHERE st.user_id = p.id
  AND p.education_level IS NULL
  AND s.education_level IS NOT NULL;

-- Trigger to auto-sync when a learner is linked to auth
CREATE OR REPLACE FUNCTION public.sync_learner_profile_level()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_level text;
BEGIN
  IF NEW.auth_user_id IS NULL THEN RETURN NEW; END IF;
  SELECT education_level INTO v_level FROM public.schools WHERE id = NEW.school_id;
  IF v_level IS NULL THEN RETURN NEW; END IF;
  UPDATE public.profiles
     SET education_level = COALESCE(education_level, v_level)
   WHERE id = NEW.auth_user_id
     AND (education_level IS NULL OR education_level = '');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_learner_profile_level ON public.school_learners;
CREATE TRIGGER trg_sync_learner_profile_level
AFTER INSERT OR UPDATE OF auth_user_id ON public.school_learners
FOR EACH ROW EXECUTE FUNCTION public.sync_learner_profile_level();

CREATE OR REPLACE FUNCTION public.sync_teacher_profile_level()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_level text;
BEGIN
  IF NEW.user_id IS NULL THEN RETURN NEW; END IF;
  SELECT education_level INTO v_level FROM public.schools WHERE id = NEW.school_id;
  IF v_level IS NULL THEN RETURN NEW; END IF;
  UPDATE public.profiles
     SET education_level = COALESCE(education_level, v_level)
   WHERE id = NEW.user_id
     AND (education_level IS NULL OR education_level = '');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_teacher_profile_level ON public.school_teachers;
CREATE TRIGGER trg_sync_teacher_profile_level
AFTER INSERT OR UPDATE OF user_id ON public.school_teachers
FOR EACH ROW EXECUTE FUNCTION public.sync_teacher_profile_level();
