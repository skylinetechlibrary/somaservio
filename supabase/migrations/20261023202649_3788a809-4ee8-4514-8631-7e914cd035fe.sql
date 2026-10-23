REVOKE EXECUTE ON FUNCTION public.shares_conversation_with(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_poll_response_counts(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_user_online(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_follow_counts(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.shares_conversation_with(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_user_online(uuid), public.get_follow_counts(uuid) TO anon, authenticated;