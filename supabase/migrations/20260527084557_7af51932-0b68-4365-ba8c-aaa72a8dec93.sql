
ALTER TABLE public.resources
  ADD COLUMN IF NOT EXISTS class_levels TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS subjects TEXT[] NOT NULL DEFAULT '{}';

-- Backfill from single-value columns where empty
UPDATE public.resources
SET class_levels = ARRAY[class_level::text]
WHERE (class_levels IS NULL OR cardinality(class_levels) = 0)
  AND class_level IS NOT NULL;

UPDATE public.resources
SET subjects = ARRAY[subject]
WHERE (subjects IS NULL OR cardinality(subjects) = 0)
  AND subject IS NOT NULL
  AND subject <> 'all';

CREATE INDEX IF NOT EXISTS idx_resources_class_levels ON public.resources USING GIN (class_levels);
CREATE INDEX IF NOT EXISTS idx_resources_subjects ON public.resources USING GIN (subjects);
