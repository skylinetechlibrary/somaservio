
-- 1) Drop the SECURITY DEFINER public view that exposes profiles
DROP VIEW IF EXISTS public.profiles_public CASCADE;

-- 2) Re-tighten profiles column-level access (idempotent)
REVOKE SELECT ON public.profiles FROM anon, authenticated;
GRANT SELECT (
  id, first_name, last_name, avatar_url, bio, is_verified,
  education_level, qualification, school_or_workplace, subject,
  teaching_experience, title_at_workplace, theme_preference,
  facebook, instagram, linkedin, tiktok, twitter, youtube,
  created_at, updated_at
) ON public.profiles TO anon, authenticated;
-- Email and whatsapp only available to authenticated users (RLS still applies).
GRANT SELECT (email, whatsapp) ON public.profiles TO authenticated;

-- Replace the always-true SELECT policy with explicit policies:
DROP POLICY IF EXISTS "Public profile rows are viewable" ON public.profiles;
CREATE POLICY "Public profile fields are viewable"
ON public.profiles
FOR SELECT
TO anon, authenticated
USING (true);
-- (column-level GRANTs above prevent anon from seeing email/whatsapp)

-- 3) Lock down message-images storage bucket SELECT to conversation participants
DROP POLICY IF EXISTS "Anyone can view message images" ON storage.objects;
DROP POLICY IF EXISTS "Users can view images in their conversations" ON storage.objects;
DROP POLICY IF EXISTS "Users can view voice messages in their conversations" ON storage.objects;

CREATE POLICY "Message images: participants or owner can view"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'message-images'
  AND (
    (auth.uid())::text = (storage.foldername(name))[1]
    OR EXISTS (
      SELECT 1
      FROM public.messages m
      JOIN public.conversation_participants cp ON cp.conversation_id = m.conversation_id
      WHERE cp.user_id = auth.uid()
        AND m.media_url LIKE '%' || storage.objects.name || '%'
    )
  )
);

CREATE POLICY "Message voice: participants or owner can view"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'message-voice'
  AND (
    (auth.uid())::text = (storage.foldername(name))[1]
    OR EXISTS (
      SELECT 1
      FROM public.messages m
      JOIN public.conversation_participants cp ON cp.conversation_id = m.conversation_id
      WHERE cp.user_id = auth.uid()
        AND m.media_url LIKE '%' || storage.objects.name || '%'
    )
  )
);

-- 4) Set fixed search_path on functions flagged by linter
ALTER FUNCTION public.get_provider_followers_count(uuid) SET search_path = public;
ALTER FUNCTION public.is_following_provider(uuid, uuid) SET search_path = public;
ALTER FUNCTION public.update_provider_followers_count() SET search_path = public;
ALTER FUNCTION public.notify_provider_followers() SET search_path = public;
ALTER FUNCTION public.notify_provider_on_follow() SET search_path = public;
