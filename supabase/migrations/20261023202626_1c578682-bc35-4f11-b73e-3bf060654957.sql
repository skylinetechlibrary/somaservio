-- user_presence
DROP POLICY IF EXISTS "Anyone can view user presence" ON public.user_presence;
DROP POLICY IF EXISTS "Authenticated users can view presence" ON public.user_presence;

CREATE OR REPLACE FUNCTION public.shares_conversation_with(_other uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM conversation_participants a
    JOIN conversation_participants b ON a.conversation_id = b.conversation_id
    WHERE a.user_id = auth.uid() AND b.user_id = _other
  )
$$;

CREATE POLICY "Users view own or chat partners presence" ON public.user_presence
FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.shares_conversation_with(user_id));

CREATE OR REPLACE FUNCTION public.is_user_online(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT is_online FROM user_presence WHERE user_id = _user_id), false)
$$;
GRANT EXECUTE ON FUNCTION public.is_user_online(uuid) TO anon, authenticated;

-- live_poll_responses
DROP POLICY IF EXISTS "Authenticated users can view poll responses" ON public.live_poll_responses;
CREATE POLICY "Voters and poll teachers view responses" ON public.live_poll_responses
FOR SELECT TO authenticated
USING (
  auth.uid() = user_id OR EXISTS (
    SELECT 1 FROM live_polls p WHERE p.id = live_poll_responses.poll_id AND p.teacher_id = auth.uid()
  )
);

CREATE OR REPLACE FUNCTION public.get_poll_response_counts(_poll_id uuid)
RETURNS TABLE(response text, total bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.response::text, count(*) FROM live_poll_responses r
  JOIN live_polls p ON p.id = r.poll_id
  WHERE r.poll_id = _poll_id AND auth.uid() IS NOT NULL
  GROUP BY r.response
$$;
GRANT EXECUTE ON FUNCTION public.get_poll_response_counts(uuid) TO authenticated;

-- followers
DROP POLICY IF EXISTS "Authenticated users can view followers" ON public.followers;
CREATE POLICY "Users view their own follow relationships" ON public.followers
FOR SELECT TO authenticated
USING (auth.uid() = follower_id OR auth.uid() = following_id);

CREATE OR REPLACE FUNCTION public.get_follow_counts(_user_id uuid)
RETURNS TABLE(followers bigint, following bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (SELECT count(*) FROM followers WHERE following_id = _user_id),
         (SELECT count(*) FROM followers WHERE follower_id = _user_id)
$$;
GRANT EXECUTE ON FUNCTION public.get_follow_counts(uuid) TO anon, authenticated;