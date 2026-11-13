-- Helpers ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.school_is_listed(_school_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.schools s
    WHERE s.id = _school_id AND s.is_active IS TRUE
  )
$$;

CREATE OR REPLACE FUNCTION public.is_school_insider(_school_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR EXISTS (SELECT 1 FROM public.schools s WHERE s.id = _school_id AND s.owner_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.school_members m
               WHERE m.school_id = _school_id AND m.user_id = auth.uid() AND m.status = 'active')
    OR EXISTS (SELECT 1 FROM public.school_administrators a
               WHERE a.school_id = _school_id AND a.user_id = auth.uid() AND COALESCE(a.is_active, true))
    OR EXISTS (SELECT 1 FROM public.school_teachers t
               WHERE t.school_id = _school_id AND t.user_id = auth.uid() AND COALESCE(t.status, 'active') = 'active')
    OR EXISTS (SELECT 1 FROM public.school_teacher_employments e
               WHERE e.school_id = _school_id AND e.user_id = auth.uid() AND COALESCE(e.status, 'active') = 'active')
    OR EXISTS (SELECT 1 FROM public.school_learners l
               WHERE l.school_id = _school_id
                 AND (l.auth_user_id = auth.uid() OR l.user_id = auth.uid())
                 AND COALESCE(l.status, 'active') = 'active')
  )
$$;

REVOKE ALL ON FUNCTION public.school_is_listed(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_school_insider(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.school_is_listed(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_school_insider(uuid) TO anon, authenticated, service_role;

-- Videos ----------------------------------------------------------------
DROP POLICY IF EXISTS "Anyone can view videos" ON public.videos;
CREATE POLICY "Published public videos are viewable"
  ON public.videos FOR SELECT TO anon, authenticated
  USING (
    COALESCE(deleted, false) = false
    AND COALESCE(is_draft, false) = false
    AND COALESCE(visibility, 'public') <> 'private'
    AND COALESCE(status, 'published') NOT IN ('draft', 'scheduled', 'hidden', 'archived')
    AND (scheduled_at IS NULL OR scheduled_at <= now())
  );
CREATE POLICY "Owners, school staff and admins view their videos"
  ON public.videos FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR owner_user_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR (
      COALESCE(published_school_id, school_id) IS NOT NULL
      AND (
        public.is_school_owner(COALESCE(published_school_id, school_id), auth.uid())
        OR public.is_active_school_teacher(auth.uid(), COALESCE(published_school_id, school_id))
        OR public.can_manage_school(COALESCE(published_school_id, school_id))
      )
    )
  );

-- School media ----------------------------------------------------------
DROP POLICY IF EXISTS "Anyone can view school media" ON public.school_media;
CREATE POLICY "Public school media is viewable"
  ON public.school_media FOR SELECT TO anon, authenticated
  USING (
    (COALESCE(is_public, true) AND public.school_is_listed(school_id))
    OR public.is_school_insider(school_id)
  );

-- School page details ---------------------------------------------------
DROP POLICY IF EXISTS "Anyone can view academic calendar" ON public.school_academic_calendar;
CREATE POLICY "Listed school academic calendar is viewable"
  ON public.school_academic_calendar FOR SELECT TO anon, authenticated
  USING (public.school_is_listed(school_id) OR public.is_school_insider(school_id));

DROP POLICY IF EXISTS "Anyone can view academics" ON public.school_academics;
CREATE POLICY "Listed school academics are viewable"
  ON public.school_academics FOR SELECT TO anon, authenticated
  USING (public.school_is_listed(school_id) OR public.is_school_insider(school_id));

DROP POLICY IF EXISTS "Anyone can view admission requirements" ON public.school_admission_requirements;
CREATE POLICY "Listed school admission requirements are viewable"
  ON public.school_admission_requirements FOR SELECT TO anon, authenticated
  USING (public.school_is_listed(school_id) OR public.is_school_insider(school_id));

DROP POLICY IF EXISTS "Anyone can view classes" ON public.school_classes;
CREATE POLICY "Listed school classes are viewable"
  ON public.school_classes FOR SELECT TO anon, authenticated
  USING (public.school_is_listed(school_id) OR public.is_school_insider(school_id));

DROP POLICY IF EXISTS "Anyone can view school core values" ON public.school_core_values;
CREATE POLICY "Listed school core values are viewable"
  ON public.school_core_values FOR SELECT TO anon, authenticated
  USING (public.school_is_listed(school_id) OR public.is_school_insider(school_id));

DROP POLICY IF EXISTS "school_curricula_read_all" ON public.school_curricula;
CREATE POLICY "Listed school curricula are viewable"
  ON public.school_curricula FOR SELECT TO anon, authenticated
  USING (public.school_is_listed(school_id) OR public.is_school_insider(school_id));

DROP POLICY IF EXISTS "Anyone can view school departments" ON public.school_departments;
CREATE POLICY "Listed school departments are viewable"
  ON public.school_departments FOR SELECT TO anon, authenticated
  USING (public.school_is_listed(school_id) OR public.is_school_insider(school_id));

DROP POLICY IF EXISTS "Anyone can view facilities" ON public.school_facilities;
CREATE POLICY "Listed school facilities are viewable"
  ON public.school_facilities FOR SELECT TO anon, authenticated
  USING (public.school_is_listed(school_id) OR public.is_school_insider(school_id));

DROP POLICY IF EXISTS "Anyone can view learning approaches" ON public.school_learning_approaches;
CREATE POLICY "Listed school learning approaches are viewable"
  ON public.school_learning_approaches FOR SELECT TO anon, authenticated
  USING (public.school_is_listed(school_id) OR public.is_school_insider(school_id));

DROP POLICY IF EXISTS "Anyone can view school subjects" ON public.school_subjects;
CREATE POLICY "Listed school subjects are viewable"
  ON public.school_subjects FOR SELECT TO anon, authenticated
  USING (public.school_is_listed(school_id) OR public.is_school_insider(school_id));

-- Course reviews --------------------------------------------------------
DROP POLICY IF EXISTS "Reviews are public" ON public.course_reviews;
CREATE POLICY "Reviews of public courses are viewable"
  ON public.course_reviews FOR SELECT TO anon, authenticated
  USING (public.course_is_public(course_id));
CREATE POLICY "Reviewers, learners and managers view course reviews"
  ON public.course_reviews FOR SELECT TO authenticated
  USING (
    learner_id = auth.uid()
    OR public.is_enrolled_in_course(course_id)
    OR public.can_manage_course(course_id)
  );

-- Resource relations ----------------------------------------------------
DROP POLICY IF EXISTS "Relations are readable" ON public.resource_relations;
CREATE POLICY "Relations between visible resources are readable"
  ON public.resource_relations FOR SELECT TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM public.resources r WHERE r.id = resource_relations.from_resource_id)
    AND EXISTS (SELECT 1 FROM public.resources r2 WHERE r2.id = resource_relations.to_resource_id)
  );

-- Engagement stats ------------------------------------------------------
DROP POLICY IF EXISTS "Aggregate engagement stats are public" ON public.content_engagement_stats;
CREATE POLICY "Engagement stats for visible content"
  ON public.content_engagement_stats FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR (content_type = 'video' AND EXISTS (SELECT 1 FROM public.videos v WHERE v.id = content_engagement_stats.content_id))
    OR (content_type = 'resource' AND EXISTS (SELECT 1 FROM public.resources r WHERE r.id = content_engagement_stats.content_id))
  );

-- Active-only taxonomy (admins keep full access via their manage policies)
DROP POLICY IF EXISTS "countries_read_all" ON public.countries;
CREATE POLICY "Active countries are viewable"
  ON public.countries FOR SELECT TO anon, authenticated
  USING (COALESCE(is_active, true));

DROP POLICY IF EXISTS "Anyone can view country education levels" ON public.country_education_levels;
CREATE POLICY "Active country education levels are viewable"
  ON public.country_education_levels FOR SELECT TO anon, authenticated
  USING (COALESCE(is_active, true));

DROP POLICY IF EXISTS "curricula_read_all" ON public.curricula;
CREATE POLICY "Active curricula are viewable"
  ON public.curricula FOR SELECT TO anon, authenticated
  USING (COALESCE(is_active, true));

DROP POLICY IF EXISTS "curriculum_classes_read_all" ON public.curriculum_classes;
CREATE POLICY "Active curriculum classes are viewable"
  ON public.curriculum_classes FOR SELECT TO anon, authenticated
  USING (COALESCE(is_active, true));

DROP POLICY IF EXISTS "curriculum_subjects_read_all" ON public.curriculum_subjects;
CREATE POLICY "Active curriculum subjects are viewable"
  ON public.curriculum_subjects FOR SELECT TO anon, authenticated
  USING (COALESCE(is_active, true));

DROP POLICY IF EXISTS "education_levels_read_all" ON public.education_levels;
CREATE POLICY "Active education levels are viewable"
  ON public.education_levels FOR SELECT TO anon, authenticated
  USING (COALESCE(is_active, true));

DROP POLICY IF EXISTS "resource_types public read" ON public.resource_types;
CREATE POLICY "Active resource types are viewable"
  ON public.resource_types FOR SELECT TO anon, authenticated
  USING (COALESCE(active, true));

DROP POLICY IF EXISTS "rtf public read" ON public.resource_type_filters;
CREATE POLICY "Active resource type filters are viewable"
  ON public.resource_type_filters FOR SELECT TO anon, authenticated
  USING (COALESCE(active, true));

DROP POLICY IF EXISTS "curriculum_defaults_read_all" ON public.curriculum_defaults;
CREATE POLICY "Defaults of active curricula are viewable"
  ON public.curriculum_defaults FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.curricula c
                 WHERE c.id = curriculum_defaults.curriculum_id AND COALESCE(c.is_active, true)));

DROP POLICY IF EXISTS "cel_read_all" ON public.curriculum_education_levels;
CREATE POLICY "Levels of active curricula are viewable"
  ON public.curriculum_education_levels FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.curricula c
                 WHERE c.id = curriculum_education_levels.curriculum_id AND COALESCE(c.is_active, true)));

-- Leftover catch-all reads (scoped policies already exist) ----------------
DROP POLICY IF EXISTS "Authenticated users can view resource likes" ON public.resource_likes;
DROP POLICY IF EXISTS "Authenticated users can view school followers" ON public.school_followers;
DROP POLICY IF EXISTS "Authenticated users can view provider followers" ON public.provider_followers;
DROP POLICY IF EXISTS "Authenticated users can view live reactions" ON public.live_reactions;