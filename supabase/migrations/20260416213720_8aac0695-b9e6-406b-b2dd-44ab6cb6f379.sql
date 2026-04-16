
-- Fix 1: Restrict school_administrators SELECT to school owners and the admin themselves (hide email/phone from public)
DROP POLICY IF EXISTS "Anyone can view school administrators" ON public.school_administrators;

CREATE POLICY "School owners can view their administrators"
ON public.school_administrators
FOR SELECT
TO authenticated
USING (
  school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid())
  OR user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

-- Fix 2: Remove overly permissive message-files SELECT policy; keep folder-scoped one
DROP POLICY IF EXISTS "Users can view files in their conversations" ON storage.objects;
