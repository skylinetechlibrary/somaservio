ALTER TABLE public.schools 
  ADD COLUMN IF NOT EXISTS boarding_type TEXT,
  ADD COLUMN IF NOT EXISTS gender_type TEXT;