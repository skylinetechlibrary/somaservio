ALTER TABLE public.schools 
  ADD COLUMN IF NOT EXISTS intro_video_url text,
  ADD COLUMN IF NOT EXISTS intro_video_path text;

ALTER TABLE public.school_updates
  ADD COLUMN IF NOT EXISTS image_path text;