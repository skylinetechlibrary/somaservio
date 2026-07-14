
ALTER TABLE public.school_resources 
  ADD COLUMN IF NOT EXISTS term text,
  ADD COLUMN IF NOT EXISTS theme text,
  ADD COLUMN IF NOT EXISTS topic text;
