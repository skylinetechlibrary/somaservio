DROP POLICY IF EXISTS "Replies visible with their review" ON public.school_review_replies;
CREATE POLICY "Replies visible with their review" ON public.school_review_replies
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.school_reviews r WHERE r.id = school_review_replies.review_id)
  );
CREATE POLICY "School managers view replies" ON public.school_review_replies
  FOR SELECT TO authenticated USING (public.can_manage_school(school_id));

DROP POLICY IF EXISTS "Followers visible to follower and school" ON public.school_followers;
CREATE POLICY "Followers visible to follower and school" ON public.school_followers
  FOR SELECT TO authenticated USING (
    user_id = auth.uid()
    OR public.is_school_owner(school_id, auth.uid())
    OR public.can_publish_for_school(school_id)
  );

DROP POLICY IF EXISTS "Ratings visible to rater and school" ON public.school_ratings;
CREATE POLICY "Ratings visible to rater and school" ON public.school_ratings
  FOR SELECT TO authenticated USING (
    user_id = auth.uid()
    OR public.is_school_owner(school_id, auth.uid())
    OR public.can_manage_school(school_id)
  );