
-- Fix class_ids column type from UUID[] to TEXT[]
ALTER TABLE public.school_teachers 
  ALTER COLUMN class_ids TYPE TEXT[] USING class_ids::TEXT[];

-- Add photo_url column for teacher photos
ALTER TABLE public.school_teachers 
  ADD COLUMN IF NOT EXISTS photo_url TEXT;
