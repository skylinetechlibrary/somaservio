
-- Helper to drop and recreate public-read SELECT policies as authenticated-only

-- followers
DO $$ BEGIN
  EXECUTE (SELECT string_agg(format('DROP POLICY IF EXISTS %I ON public.followers;', polname), ' ')
           FROM pg_policies JOIN pg_policy ON pg_policy.polname = policyname
           WHERE schemaname='public' AND tablename='followers' AND cmd='SELECT');
EXCEPTION WHEN OTHERS THEN NULL; END $$;
DROP POLICY IF EXISTS "Followers are viewable by everyone" ON public.followers;
DROP POLICY IF EXISTS "Anyone can view followers" ON public.followers;
DROP POLICY IF EXISTS "Public can view followers" ON public.followers;
CREATE POLICY "Authenticated users can view followers"
  ON public.followers FOR SELECT TO authenticated USING (true);

-- provider_followers
DROP POLICY IF EXISTS "Provider followers are viewable by everyone" ON public.provider_followers;
DROP POLICY IF EXISTS "Anyone can view provider followers" ON public.provider_followers;
DROP POLICY IF EXISTS "Public can view provider followers" ON public.provider_followers;
CREATE POLICY "Authenticated users can view provider followers"
  ON public.provider_followers FOR SELECT TO authenticated USING (true);

-- school_followers
DROP POLICY IF EXISTS "School followers are viewable by everyone" ON public.school_followers;
DROP POLICY IF EXISTS "Anyone can view school followers" ON public.school_followers;
DROP POLICY IF EXISTS "Public can view school followers" ON public.school_followers;
CREATE POLICY "Authenticated users can view school followers"
  ON public.school_followers FOR SELECT TO authenticated USING (true);

-- user_presence
DROP POLICY IF EXISTS "User presence is viewable by everyone" ON public.user_presence;
DROP POLICY IF EXISTS "Anyone can view presence" ON public.user_presence;
DROP POLICY IF EXISTS "Public can view presence" ON public.user_presence;
CREATE POLICY "Authenticated users can view presence"
  ON public.user_presence FOR SELECT TO authenticated USING (true);

-- live_reactions
DROP POLICY IF EXISTS "Anyone can view live reactions" ON public.live_reactions;
DROP POLICY IF EXISTS "Live reactions are viewable by everyone" ON public.live_reactions;
DROP POLICY IF EXISTS "Public can view live reactions" ON public.live_reactions;
CREATE POLICY "Authenticated users can view live reactions"
  ON public.live_reactions FOR SELECT TO authenticated USING (true);

-- live_poll_responses
DROP POLICY IF EXISTS "Anyone can view poll responses" ON public.live_poll_responses;
DROP POLICY IF EXISTS "Poll responses are viewable by everyone" ON public.live_poll_responses;
DROP POLICY IF EXISTS "Public can view poll responses" ON public.live_poll_responses;
CREATE POLICY "Authenticated users can view poll responses"
  ON public.live_poll_responses FOR SELECT TO authenticated USING (true);

-- video_views
DROP POLICY IF EXISTS "Anyone can view video views" ON public.video_views;
DROP POLICY IF EXISTS "Video views are viewable by everyone" ON public.video_views;
DROP POLICY IF EXISTS "Public can view video views" ON public.video_views;
CREATE POLICY "Authenticated users can view video views"
  ON public.video_views FOR SELECT TO authenticated USING (true);

-- video_likes
DROP POLICY IF EXISTS "Anyone can view video likes" ON public.video_likes;
DROP POLICY IF EXISTS "Video likes are viewable by everyone" ON public.video_likes;
DROP POLICY IF EXISTS "Public can view video likes" ON public.video_likes;
CREATE POLICY "Authenticated users can view video likes"
  ON public.video_likes FOR SELECT TO authenticated USING (true);

-- resource_likes
DROP POLICY IF EXISTS "Anyone can view resource likes" ON public.resource_likes;
DROP POLICY IF EXISTS "Resource likes are viewable by everyone" ON public.resource_likes;
DROP POLICY IF EXISTS "Public can view resource likes" ON public.resource_likes;
CREATE POLICY "Authenticated users can view resource likes"
  ON public.resource_likes FOR SELECT TO authenticated USING (true);

-- message-files bucket: allow conversation participants to read files referenced in messages they can see
DROP POLICY IF EXISTS "Conversation participants can view message files" ON storage.objects;
CREATE POLICY "Conversation participants can view message files"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'message-files'
    AND EXISTS (
      SELECT 1
      FROM public.messages m
      JOIN public.conversation_participants cp
        ON cp.conversation_id = m.conversation_id
      WHERE cp.user_id = auth.uid()
        AND m.media_url LIKE '%' || storage.objects.name || '%'
    )
  );
