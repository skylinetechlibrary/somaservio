INSERT INTO public.country_education_levels (country_id, education_level, is_active, display_order)
SELECT c.country_id, cel.education_level, true, COALESCE(el.display_order, 0)
FROM public.curriculum_education_levels cel
JOIN public.curricula c ON c.id = cel.curriculum_id AND c.is_active
LEFT JOIN public.education_levels el ON el.id = cel.education_level
ON CONFLICT (country_id, education_level) DO UPDATE SET is_active = true;

UPDATE public.country_education_levels tgt
SET is_active = true
WHERE EXISTS (
  SELECT 1 FROM public.curriculum_education_levels cel
  JOIN public.curricula c ON c.id = cel.curriculum_id AND c.is_active
  WHERE c.country_id = tgt.country_id AND cel.education_level = tgt.education_level
);