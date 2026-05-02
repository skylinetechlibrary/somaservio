
-- 1) Restrict job_seeker_profiles public read to authenticated users only
DROP POLICY IF EXISTS "Anyone can view visible job seeker profiles" ON public.job_seeker_profiles;
CREATE POLICY "Authenticated users can view visible job seeker profiles"
ON public.job_seeker_profiles
FOR SELECT
TO authenticated
USING (is_visible = true);

-- 2) Replace permissive realtime.messages ELSE true with ELSE false
DROP POLICY IF EXISTS "Authenticated users scoped realtime access" ON realtime.messages;
CREATE POLICY "Authenticated users scoped realtime access"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  CASE
    WHEN realtime.topic() LIKE 'conversation:%' THEN EXISTS (
      SELECT 1 FROM public.conversation_participants cp
      WHERE cp.user_id = auth.uid()
        AND cp.conversation_id::text = split_part(realtime.topic(), ':', 2)
    )
    WHEN realtime.topic() LIKE 'private:%' THEN
      split_part(realtime.topic(), ':', 2) = auth.uid()::text
    ELSE false
  END
);

-- 3) Lock down SECURITY DEFINER helper functions in public schema
-- Revoke from anon/public; grant only to authenticated where needed.
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.can_message_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_message_user(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.can_download_resource(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_download_resource(uuid, uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_or_create_conversation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_or_create_conversation(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.user_is_in_conversation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_is_in_conversation(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_user_blocked_in_session(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_user_blocked_in_session(uuid, uuid, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.can_access_resource_index(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_resource_index(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.match_resource_document_chunks(uuid, double precision[], integer, double precision) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.match_resource_document_chunks(uuid, double precision[], integer, double precision) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.increment_viewer_count(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.increment_viewer_count(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.increment_preview_count(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.increment_preview_count(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.generate_secret_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_secret_code() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.generate_learner_uid(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_learner_uid(text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.generate_teacher_uid(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_teacher_uid(text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.refresh_dm_pair_key(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.refresh_dm_pair_key(uuid) TO authenticated;

-- Read-only aggregate helpers can stay accessible to authenticated only
REVOKE EXECUTE ON FUNCTION public.get_school_average_rating(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_school_average_rating(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_school_followers_count(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_school_followers_count(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_provider_followers_count(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_provider_followers_count(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_provider_average_rating(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_provider_average_rating(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_following_provider(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_following_provider(uuid, uuid) TO authenticated;
