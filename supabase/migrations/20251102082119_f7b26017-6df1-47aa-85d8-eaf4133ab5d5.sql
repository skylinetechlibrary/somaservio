-- Add RLS policy to allow authenticated users to upload resources
CREATE POLICY "Authenticated users can create resources" 
ON public.resources 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() = uploader_id);