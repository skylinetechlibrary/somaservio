-- Add category and subcategory columns to videos table
ALTER TABLE public.videos 
ADD COLUMN IF NOT EXISTS category text,
ADD COLUMN IF NOT EXISTS subcategory text;