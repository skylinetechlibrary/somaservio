DROP POLICY IF EXISTS "Replies are viewable by everyone" ON public.school_review_replies;
CREATE POLICY "Replies visible with their review" ON public.school_review_replies
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.school_reviews r WHERE r.id = school_review_replies.review_id)
    OR public.can_manage_school(school_id)
  );

DROP POLICY IF EXISTS "Anyone can view school administration" ON public.school_administration;
CREATE POLICY "View administration of visible schools" ON public.school_administration
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_administration.school_id)
    OR public.is_school_owner(school_id, auth.uid())
  );

DROP POLICY IF EXISTS "ste_public_read" ON public.school_teacher_employments;
CREATE POLICY "ste_school_scoped_read" ON public.school_teacher_employments
  FOR SELECT TO authenticated USING (
    user_id = auth.uid()
    OR public.is_school_owner(school_id, auth.uid())
    OR public.can_publish_for_school(school_id)
  );

DROP POLICY IF EXISTS "Anyone can view reactions" ON public.live_reactions;
CREATE POLICY "View reactions in visible live sessions" ON public.live_reactions
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.live_sessions s WHERE s.id = live_reactions.session_id)
  );

DROP POLICY IF EXISTS "Anyone can view downloads" ON public.school_downloads;
CREATE POLICY "View active downloads of visible schools" ON public.school_downloads
  FOR SELECT USING (
    (status = 'active' AND EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_downloads.school_id))
    OR public.is_school_owner(school_id, auth.uid())
  );

DROP POLICY IF EXISTS "Anyone can view follower counts" ON public.provider_followers;
CREATE POLICY "Followers visible to follower and provider" ON public.provider_followers
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.service_providers sp WHERE sp.id = provider_followers.provider_id AND sp.user_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS "Anyone can view ratings" ON public.provider_ratings;
CREATE POLICY "Ratings visible to rater and provider" ON public.provider_ratings
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.service_providers sp WHERE sp.id = provider_ratings.provider_id AND sp.user_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS "Anyone can view likes" ON public.resource_likes;
CREATE POLICY "Users view own resource likes" ON public.resource_likes
  FOR SELECT USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Anyone can read likes" ON public.anthem_likes;
CREATE POLICY "Users view own anthem likes" ON public.anthem_likes
  FOR SELECT USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Certificates are verifiable" ON public.course_certificates;
CREATE POLICY "Certificates visible to learner and course managers" ON public.course_certificates
  FOR SELECT TO authenticated USING (
    learner_id = auth.uid()
    OR public.can_manage_course(course_id)
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE OR REPLACE FUNCTION public.verify_course_certificate(_code text)
RETURNS TABLE(certificate_code text, learner_name text, course_title text, instructor_name text, issued_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.certificate_code, c.learner_name, c.course_title, c.instructor_name, c.issued_at
  FROM public.course_certificates c
  WHERE _code IS NOT NULL AND length(btrim(_code)) BETWEEN 4 AND 64
    AND c.certificate_code = btrim(_code)
  LIMIT 1
$$;
REVOKE EXECUTE ON FUNCTION public.verify_course_certificate(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_course_certificate(text) TO anon, authenticated;

DROP POLICY IF EXISTS "Authenticated users can view profiles" ON public.profiles;
CREATE POLICY "Signed-in members view public profile details" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

DO $$
DECLARE cols text;
BEGIN
  SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO cols
  FROM pg_attribute
  WHERE attrelid = 'public.profiles'::regclass AND attnum > 0 AND NOT attisdropped
    AND attname <> 'phone';
  EXECUTE 'REVOKE SELECT ON public.profiles FROM anon, authenticated';
  EXECUTE format('GRANT SELECT (%s) ON public.profiles TO anon, authenticated', cols);
END $$;
GRANT ALL ON public.profiles TO service_role;

CREATE OR REPLACE FUNCTION public.get_my_profile_phone()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT phone FROM public.profiles WHERE id = auth.uid()
$$;
REVOKE EXECUTE ON FUNCTION public.get_my_profile_phone() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_profile_phone() TO authenticated;

DROP POLICY IF EXISTS "Anyone can view followers count" ON public.school_followers;
CREATE POLICY "Followers visible to follower and school" ON public.school_followers
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.is_school_owner(school_id, auth.uid())
    OR public.can_publish_for_school(school_id)
  );

DROP POLICY IF EXISTS "Anyone can view media likes" ON public.school_media_likes;
CREATE POLICY "Users view own media likes" ON public.school_media_likes
  FOR SELECT USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Anyone can read comments" ON public.anthem_comments;
CREATE POLICY "View visible comments on visible anthems" ON public.anthem_comments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.anthems a
      WHERE a.id = anthem_comments.anthem_id
        AND (
          NOT anthem_comments.is_hidden
          OR anthem_comments.user_id = auth.uid()
          OR a.uploader_id = auth.uid()
          OR public.has_role(auth.uid(), 'admin')
        )
    )
  );

DROP POLICY IF EXISTS "Authenticated users can view video likes" ON public.video_likes;
CREATE POLICY "Likes visible to liker and video owner" ON public.video_likes
  FOR SELECT TO authenticated USING (
    user_id = auth.uid()
    OR public.is_video_owner(video_id)
    OR public.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS "Anyone can view uneb results" ON public.school_uneb_results;
CREATE POLICY "View results of visible schools" ON public.school_uneb_results
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_uneb_results.school_id)
    OR public.is_school_owner(school_id, auth.uid())
  );

DROP POLICY IF EXISTS "Anyone can view ratings" ON public.school_ratings;
CREATE POLICY "Ratings visible to rater and school" ON public.school_ratings
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.is_school_owner(school_id, auth.uid())
    OR public.can_manage_school(school_id)
  );

DROP POLICY IF EXISTS "Likes are viewable by everyone" ON public.school_review_likes;
CREATE POLICY "Users view own review likes" ON public.school_review_likes
  FOR SELECT USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.get_school_engagement_stats(_school_ids uuid[])
RETURNS TABLE(school_id uuid, average_rating numeric, ratings_count integer, followers_count integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.id,
    COALESCE((SELECT round(avg(r.rating)::numeric, 1) FROM public.school_ratings r WHERE r.school_id = s.id), 0),
    (SELECT count(*)::int FROM public.school_ratings r WHERE r.school_id = s.id),
    (SELECT count(*)::int FROM public.school_followers f WHERE f.school_id = s.id)
  FROM unnest(COALESCE(_school_ids[1:500], '{}')) AS s(id)
$$;
REVOKE EXECUTE ON FUNCTION public.get_school_engagement_stats(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_school_engagement_stats(uuid[]) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_provider_rating_summaries(_provider_ids uuid[])
RETURNS TABLE(provider_id uuid, average_rating numeric, ratings_count integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id,
    COALESCE((SELECT round(avg(r.rating)::numeric, 1) FROM public.provider_ratings r WHERE r.provider_id = p.id), 0),
    (SELECT count(*)::int FROM public.provider_ratings r WHERE r.provider_id = p.id)
  FROM unnest(COALESCE(_provider_ids[1:500], '{}')) AS p(id)
$$;
REVOKE EXECUTE ON FUNCTION public.get_provider_rating_summaries(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_provider_rating_summaries(uuid[]) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_school_review_like_counts(_review_ids uuid[])
RETURNS TABLE(review_id uuid, likes_count integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.id, (SELECT count(*)::int FROM public.school_review_likes l WHERE l.review_id = r.id)
  FROM unnest(COALESCE(_review_ids[1:500], '{}')) AS r(id)
$$;
REVOKE EXECUTE ON FUNCTION public.get_school_review_like_counts(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_school_review_like_counts(uuid[]) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_provider_followers_count(provider_uuid uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(COUNT(*)::integer, 0) FROM public.provider_followers WHERE provider_id = provider_uuid;
$$;