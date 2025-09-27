-- Add term field to resources table
ALTER TABLE public.resources 
ADD COLUMN term text;