UPDATE public.education_levels el
SET is_active = true
WHERE el.is_active = false
  AND EXISTS (
    SELECT 1
    FROM public.curriculum_education_levels cel
    WHERE cel.education_level = el.id
  );

UPDATE public.country_education_levels cel
SET is_active = true
WHERE cel.is_active = false
  AND EXISTS (
    SELECT 1
    FROM public.curricula c
    JOIN public.curriculum_education_levels cul
      ON cul.curriculum_id = c.id
     AND cul.education_level = cel.education_level
    WHERE c.country_id = cel.country_id
      AND c.is_active = true
  );

CREATE OR REPLACE FUNCTION public.ensure_curriculum_level_is_visible()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  curriculum_country_id uuid;
  level_order integer;
BEGIN
  SELECT country_id INTO curriculum_country_id
  FROM public.curricula
  WHERE id = NEW.curriculum_id;

  SELECT display_order INTO level_order
  FROM public.education_levels
  WHERE id = NEW.education_level;

  UPDATE public.education_levels
  SET is_active = true
  WHERE id = NEW.education_level;

  INSERT INTO public.country_education_levels (
    country_id,
    education_level,
    display_order,
    is_active
  )
  VALUES (
    curriculum_country_id,
    NEW.education_level,
    COALESCE(level_order, 0),
    true
  )
  ON CONFLICT (country_id, education_level)
  DO UPDATE SET is_active = true;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ensure_curriculum_level_is_visible
ON public.curriculum_education_levels;

CREATE TRIGGER trg_ensure_curriculum_level_is_visible
AFTER INSERT OR UPDATE OF education_level, curriculum_id
ON public.curriculum_education_levels
FOR EACH ROW
EXECUTE FUNCTION public.ensure_curriculum_level_is_visible();