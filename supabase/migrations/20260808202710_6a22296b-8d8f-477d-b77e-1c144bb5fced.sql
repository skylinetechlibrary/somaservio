ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_suspended boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS suspended_at timestamptz;

-- Keep uploads when an auth account is removed
ALTER TABLE public.videos DROP CONSTRAINT IF EXISTS videos_user_id_fkey;
ALTER TABLE public.videos
  ADD CONSTRAINT videos_user_id_fkey FOREIGN KEY (user_id)
  REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.resources DROP CONSTRAINT IF EXISTS resources_uploader_id_fkey;
ALTER TABLE public.resources
  ADD CONSTRAINT resources_uploader_id_fkey FOREIGN KEY (uploader_id)
  REFERENCES auth.users(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
CREATE POLICY "Admins can update any profile"
ON public.profiles FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));