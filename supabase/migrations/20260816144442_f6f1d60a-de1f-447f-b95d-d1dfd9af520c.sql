ALTER TABLE public.school_classes
  ADD COLUMN IF NOT EXISTS class_level text;

ALTER TABLE public.school_subjects
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'library',
  ADD COLUMN IF NOT EXISTS syllabus_subject_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'school_subjects_source_check'
  ) THEN
    ALTER TABLE public.school_subjects
      ADD CONSTRAINT school_subjects_source_check CHECK (source IN ('library','school'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS school_subjects_school_name_unique
  ON public.school_subjects (school_id, lower(name));