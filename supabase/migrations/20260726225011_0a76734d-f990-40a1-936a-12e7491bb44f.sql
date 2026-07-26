ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS hero_home_image_url text,
  ADD COLUMN IF NOT EXISTS hero_home_title text,
  ADD COLUMN IF NOT EXISTS hero_home_message text,
  ADD COLUMN IF NOT EXISTS hero_academics_image_url text,
  ADD COLUMN IF NOT EXISTS hero_academics_title text,
  ADD COLUMN IF NOT EXISTS hero_academics_message text,
  ADD COLUMN IF NOT EXISTS hero_administration_image_url text,
  ADD COLUMN IF NOT EXISTS hero_administration_title text,
  ADD COLUMN IF NOT EXISTS hero_administration_message text,
  ADD COLUMN IF NOT EXISTS hero_updates_image_url text,
  ADD COLUMN IF NOT EXISTS hero_updates_title text,
  ADD COLUMN IF NOT EXISTS hero_updates_message text;