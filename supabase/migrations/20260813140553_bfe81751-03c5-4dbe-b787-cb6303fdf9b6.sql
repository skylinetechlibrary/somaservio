ALTER TABLE public.school_classes
  ADD COLUMN IF NOT EXISTS streams text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS subject_ids uuid[] NOT NULL DEFAULT '{}'::uuid[];

UPDATE public.school_classes
SET streams = ARRAY[stream]
WHERE stream IS NOT NULL AND btrim(stream) <> '' AND cardinality(streams) = 0;

ALTER TABLE public.school_resources
  ADD COLUMN IF NOT EXISTS stream text;