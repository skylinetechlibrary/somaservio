
-- Allow admins to update profile verification & other profile fields
CREATE POLICY "Admins can update any profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Allow admins to update exam board verification
CREATE POLICY "Admins can update any exam board"
ON public.exam_boards
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Convert resources.resource_type from enum to text so admin-managed
-- resource types (created dynamically) are all valid.
ALTER TABLE public.resources
  ALTER COLUMN resource_type TYPE text USING resource_type::text;
