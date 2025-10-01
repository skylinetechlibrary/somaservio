-- Fix the INSERT policy for videos table to properly validate user_id
DROP POLICY IF EXISTS "Authenticated users can create videos" ON public.videos;

CREATE POLICY "Authenticated users can create videos" 
ON public.videos 
FOR INSERT 
WITH CHECK (
  auth.uid() IS NOT NULL AND 
  user_id = auth.uid()
);