REVOKE EXECUTE ON FUNCTION public.creator_comment_restrictions_before_write() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.video_comment_enforce_restrictions() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.video_comment_before_write() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.saved_videos_bump_count() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.video_views_bump_count() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_video_bookmark_count() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.comment_has_restricted_word(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_video_comment_hidden(uuid, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_creator_engagement() FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.is_video_owner(_video_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (SELECT 1 FROM public.videos WHERE id = _video_id AND user_id = auth.uid())
$$;