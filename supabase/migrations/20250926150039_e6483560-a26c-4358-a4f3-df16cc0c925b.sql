-- Allow anonymous uploads by updating RLS policies
DROP POLICY IF EXISTS "Authenticated users can upload resources" ON public.resources;
DROP POLICY IF EXISTS "Users can delete their own resources" ON public.resources;
DROP POLICY IF EXISTS "Users can update their own resources" ON public.resources;

-- Create new policies that allow anonymous operations
CREATE POLICY "Anyone can upload resources" 
ON public.resources 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Anyone can update resources" 
ON public.resources 
FOR UPDATE 
USING (true);

CREATE POLICY "Anyone can delete resources" 
ON public.resources 
FOR DELETE 
USING (true);

-- Make uploader_id nullable since we won't track users
ALTER TABLE public.resources ALTER COLUMN uploader_id DROP NOT NULL;