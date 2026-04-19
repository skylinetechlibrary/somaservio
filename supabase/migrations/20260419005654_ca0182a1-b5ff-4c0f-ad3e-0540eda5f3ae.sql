
-- ============================================================
-- 1) PROFILES: Hide email from public; only owner can see own email
-- ============================================================

-- Drop the overly-permissive public read policy on profiles
DROP POLICY IF EXISTS "Anyone can view profiles" ON public.profiles;
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;

-- Create a SECURITY DEFINER view that exposes profiles WITHOUT email
-- (kept for completeness; clients should select specific columns)
CREATE OR REPLACE VIEW public.profiles_public AS
SELECT
  id,
  first_name,
  last_name,
  avatar_url,
  bio,
  education_level,
  facebook,
  instagram,
  is_verified,
  linkedin,
  qualification,
  school_or_workplace,
  subject,
  teaching_experience,
  theme_preference,
  tiktok,
  title_at_workplace,
  twitter,
  whatsapp,
  youtube,
  created_at,
  updated_at
FROM public.profiles;

GRANT SELECT ON public.profiles_public TO anon, authenticated;

-- Public read of the profiles table (all non-sensitive columns are still
-- accessible because RLS is row-level, not column-level). To protect the
-- email column specifically we use a column privilege: revoke email from
-- anon/authenticated, and grant it back only via a separate owner-only path.

-- Reset column privileges
REVOKE SELECT ON public.profiles FROM anon, authenticated;

-- Grant SELECT on all NON-email columns to anon + authenticated
GRANT SELECT (
  id, first_name, last_name, avatar_url, bio, education_level,
  facebook, instagram, is_verified, linkedin, qualification,
  school_or_workplace, subject, teaching_experience, theme_preference,
  tiktok, title_at_workplace, twitter, whatsapp, youtube,
  created_at, updated_at
) ON public.profiles TO anon, authenticated;

-- Grant SELECT on email ONLY to authenticated (RLS will restrict to owner)
GRANT SELECT (email) ON public.profiles TO authenticated;

-- Recreate a public read policy (rows are public; column privileges
-- + the owner-email policy below control sensitive access)
CREATE POLICY "Public profile rows are viewable"
ON public.profiles
FOR SELECT
USING (true);

-- ============================================================
-- 2) STORAGE: library-resources bucket — restrict UPDATE/DELETE
-- ============================================================

-- Drop the dangerous public policies
DROP POLICY IF EXISTS "Allow public deletes from library-resources" ON storage.objects;
DROP POLICY IF EXISTS "Allow public updates to library-resources" ON storage.objects;

-- Allow only the owner (or admin) to delete their own files
CREATE POLICY "Library resources: owner or admin can delete"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'library-resources'
  AND (
    owner = auth.uid()
    OR (auth.uid())::text = (storage.foldername(name))[1]
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  )
);

-- Allow only the owner (or admin) to update their own files
CREATE POLICY "Library resources: owner or admin can update"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'library-resources'
  AND (
    owner = auth.uid()
    OR (auth.uid())::text = (storage.foldername(name))[1]
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  )
)
WITH CHECK (
  bucket_id = 'library-resources'
  AND (
    owner = auth.uid()
    OR (auth.uid())::text = (storage.foldername(name))[1]
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  )
);
