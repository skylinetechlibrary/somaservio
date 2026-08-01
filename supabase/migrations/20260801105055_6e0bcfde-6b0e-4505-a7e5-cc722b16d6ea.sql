ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS intro_video_thumbnail_url text,
  ADD COLUMN IF NOT EXISTS intro_video_thumbnail_path text;