
-- Extend school_downloads with metadata & status
ALTER TABLE public.school_downloads
  ADD COLUMN IF NOT EXISTS mime_type text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS file_path text;

-- Extend school_academic_calendar to support events (in addition to terms)
ALTER TABLE public.school_academic_calendar
  ALTER COLUMN academic_year DROP NOT NULL,
  ALTER COLUMN term_name DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS entry_type text NOT NULL DEFAULT 'term',
  ADD COLUMN IF NOT EXISTS event_date date,
  ADD COLUMN IF NOT EXISTS event_title text,
  ADD COLUMN IF NOT EXISTS event_description text,
  ADD COLUMN IF NOT EXISTS event_type text,
  ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 0;
