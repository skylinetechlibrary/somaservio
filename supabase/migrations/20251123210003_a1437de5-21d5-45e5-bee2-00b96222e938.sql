-- Add theme_preference column to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS theme_preference TEXT DEFAULT 'default';

COMMENT ON COLUMN profiles.theme_preference IS 'User selected color theme: default, ocean, nature, sunset, or dark';