ALTER TABLE public.platform_features
  ADD COLUMN IF NOT EXISTS depends_on text[] NOT NULL DEFAULT '{}';

INSERT INTO public.platform_features (key, enabled, label, description)
VALUES ('assignments', true, 'Assignments & Quizzes', 'School assignments, quizzes, homework and competitions.')
ON CONFLICT (key) DO NOTHING;

UPDATE public.platform_features SET depends_on = ARRAY['jobs'] WHERE key = 'job_seekers';
UPDATE public.platform_features SET depends_on = ARRAY['schools'] WHERE key = 'assignments';

CREATE OR REPLACE FUNCTION public.features_enabled(_keys text[])
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH RECURSIVE required(key, path) AS (
    SELECT k.key, ARRAY[k.key] FROM unnest(coalesce(_keys, '{}')) AS k(key)
    UNION ALL
    SELECT d.key, r.path || d.key
    FROM required r
    JOIN public.platform_features p ON p.key = r.key
    CROSS JOIN LATERAL unnest(p.depends_on) AS d(key)
    WHERE NOT d.key = ANY(r.path)
  )
  SELECT coalesce((
    SELECT bool_and(coalesce(f.enabled, true))
    FROM required r
    LEFT JOIN public.platform_features f ON f.key = r.key
  ), true)
$$;

CREATE OR REPLACE FUNCTION public.feature_enabled(_key text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$ SELECT public.features_enabled(ARRAY[_key]) $$;

CREATE OR REPLACE FUNCTION public.assert_features_enabled(_keys text[])
RETURNS void
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.features_enabled(_keys) THEN
    RAISE EXCEPTION 'This feature is currently unavailable' USING ERRCODE = '42501';
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.feature_enabled(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.features_enabled(text[]) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.assert_features_enabled(text[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.notification_feature_keys(_related_type text, _type text)
RETURNS text[]
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE lower(coalesce(_related_type, _type, ''))
    WHEN 'resource' THEN ARRAY['library'] WHEN 'resources' THEN ARRAY['library']
    WHEN 'video' THEN ARRAY['videos'] WHEN 'videos' THEN ARRAY['videos']
    WHEN 'job' THEN ARRAY['jobs'] WHEN 'jobs' THEN ARRAY['jobs']
    WHEN 'job_application' THEN ARRAY['jobs'] WHEN 'application' THEN ARRAY['jobs']
    WHEN 'job_seeker' THEN ARRAY['job_seekers']
    WHEN 'exam' THEN ARRAY['exams'] WHEN 'exam_order' THEN ARRAY['exams']
    WHEN 'service' THEN ARRAY['services'] WHEN 'provider_service' THEN ARRAY['services']
    WHEN 'service_provider' THEN ARRAY['services']
    WHEN 'school' THEN ARRAY['schools'] WHEN 'school_update' THEN ARRAY['schools']
    WHEN 'school_review' THEN ARRAY['schools'] WHEN 'organization_invitation' THEN ARRAY['schools']
    WHEN 'message' THEN ARRAY['messages'] WHEN 'chat' THEN ARRAY['messages']
    WHEN 'conversation' THEN ARRAY['messages']
    WHEN 'anthem' THEN ARRAY['anthems']
    WHEN 'live' THEN ARRAY['live'] WHEN 'live_session' THEN ARRAY['live']
    WHEN 'course' THEN ARRAY['courses'] WHEN 'course_order' THEN ARRAY['courses']
    ELSE '{}'::text[]
  END
$$;

CREATE OR REPLACE FUNCTION public.school_quiz_availability(_quiz_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT coalesce((
    SELECT public.feature_enabled('schools') AND CASE
      WHEN q.quiz_type = 'exam' THEN public.feature_enabled('exams')
      ELSE public.feature_enabled('assignments')
    END
    FROM public.school_quizzes q WHERE q.id = _quiz_id
  ), false)
$$;

CREATE OR REPLACE FUNCTION public.school_media_availability(_media_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT coalesce((
    SELECT public.feature_enabled('schools') AND
      (m.media_type <> 'video' OR public.feature_enabled('videos'))
    FROM public.school_media m WHERE m.id = _media_id
  ), false)
$$;

GRANT EXECUTE ON FUNCTION public.school_quiz_availability(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.school_media_availability(uuid) TO anon, authenticated, service_role;

DO $$
DECLARE
  item record;
  expression text;
BEGIN
  FOR item IN
    SELECT * FROM (VALUES
      ('resources', 'public.feature_enabled(''library'')'),
      ('resource_attachments', 'public.feature_enabled(''library'')'),
      ('resource_likes', 'public.feature_enabled(''library'')'),
      ('saved_resources', 'public.feature_enabled(''library'')'),
      ('downloads', 'public.feature_enabled(''library'')'),
      ('resource_documents', 'public.feature_enabled(''library'')'),
      ('resource_document_chunks', 'public.feature_enabled(''library'')'),
      ('resource_relations', 'public.feature_enabled(''library'')'),
      ('videos', 'public.feature_enabled(''videos'')'),
      ('video_comment_likes', 'public.feature_enabled(''videos'')'),
      ('video_comments', 'public.feature_enabled(''videos'')'),
      ('video_likes', 'public.feature_enabled(''videos'')'),
      ('video_shares', 'public.feature_enabled(''videos'')'),
      ('video_views', 'public.feature_enabled(''videos'')'),
      ('video_watch_sessions', 'public.feature_enabled(''videos'')'),
      ('saved_videos', 'public.feature_enabled(''videos'')'),
      ('media_processing_jobs', 'public.feature_enabled(''videos'')'),
      ('live_sessions', 'public.feature_enabled(''live'')'),
      ('live_attendance', 'public.feature_enabled(''live'')'),
      ('live_blocked_users', 'public.feature_enabled(''live'')'),
      ('live_hands', 'public.feature_enabled(''live'')'),
      ('live_poll_responses', 'public.feature_enabled(''live'')'),
      ('live_polls', 'public.feature_enabled(''live'')'),
      ('live_questions', 'public.feature_enabled(''live'')'),
      ('live_reactions', 'public.feature_enabled(''live'')'),
      ('scheduled_sessions', 'public.feature_enabled(''live'')'),
      ('exams', 'public.feature_enabled(''exams'')'),
      ('exam_order_items', 'public.feature_enabled(''exams'')'),
      ('exam_orders', 'public.feature_enabled(''exams'')'),
      ('exam_prices', 'public.feature_enabled(''exams'')'),
      ('courses', 'public.feature_enabled(''courses'')'),
      ('course_certificates', 'public.feature_enabled(''courses'')'),
      ('course_enrollments', 'public.feature_enabled(''courses'')'),
      ('course_lessons', 'public.feature_enabled(''courses'')'),
      ('course_modules', 'public.feature_enabled(''courses'')'),
      ('course_orders', 'public.feature_enabled(''courses'')'),
      ('course_payments', 'public.feature_enabled(''courses'')'),
      ('course_progress', 'public.feature_enabled(''courses'')'),
      ('course_questions', 'public.feature_enabled(''courses'')'),
      ('course_quizzes', 'public.feature_enabled(''courses'')'),
      ('course_reviews', 'public.feature_enabled(''courses'')'),
      ('course_submissions', 'public.feature_enabled(''courses'')'),
      ('service_providers', 'public.feature_enabled(''services'')'),
      ('provider_followers', 'public.feature_enabled(''services'')'),
      ('provider_gallery', 'public.feature_enabled(''services'')'),
      ('provider_quote_requests', 'public.feature_enabled(''services'')'),
      ('provider_ratings', 'public.feature_enabled(''services'')'),
      ('provider_reports', 'public.feature_enabled(''services'')'),
      ('provider_reviews', 'public.feature_enabled(''services'')'),
      ('provider_schools_served', 'public.feature_enabled(''services'')'),
      ('provider_services', 'public.feature_enabled(''services'')'),
      ('saved_providers', 'public.feature_enabled(''services'')'),
      ('jobs', 'public.feature_enabled(''jobs'')'),
      ('job_application_views', 'public.feature_enabled(''jobs'')'),
      ('job_applications', 'public.feature_enabled(''jobs'')'),
      ('saved_jobs', 'public.feature_enabled(''jobs'')'),
      ('job_seeker_profiles', 'public.feature_enabled(''job_seekers'')'),
      ('ai_tutor_messages', 'public.feature_enabled(''ai_tutor'')'),
      ('ai_tutor_sessions', 'public.feature_enabled(''ai_tutor'')'),
      ('anthems', 'public.feature_enabled(''anthems'')'),
      ('anthem_comments', 'public.feature_enabled(''anthems'')'),
      ('anthem_likes', 'public.feature_enabled(''anthems'')'),
      ('anthem_saves', 'public.feature_enabled(''anthems'')'),
      ('conversations', 'public.feature_enabled(''messages'')'),
      ('conversation_participants', 'public.feature_enabled(''messages'')'),
      ('messages', 'public.feature_enabled(''messages'')'),
      ('message_reactions', 'public.feature_enabled(''messages'')'),
      ('message_read_receipts', 'public.feature_enabled(''messages'')'),
      ('typing_indicators', 'public.feature_enabled(''messages'')'),
      ('schools', 'public.feature_enabled(''schools'')'),
      ('school_academic_calendar', 'public.feature_enabled(''schools'')'),
      ('school_academics', 'public.feature_enabled(''schools'')'),
      ('school_activity_logs', 'public.feature_enabled(''schools'')'),
      ('school_admin_reports', 'public.feature_enabled(''schools'')'),
      ('school_administration', 'public.feature_enabled(''schools'')'),
      ('school_administrators', 'public.feature_enabled(''schools'')'),
      ('school_admission_requirements', 'public.feature_enabled(''schools'')'),
      ('school_applications', 'public.feature_enabled(''schools'')'),
      ('school_classes', 'public.feature_enabled(''schools'')'),
      ('school_core_values', 'public.feature_enabled(''schools'')'),
      ('school_curricula', 'public.feature_enabled(''schools'')'),
      ('school_departments', 'public.feature_enabled(''schools'')'),
      ('school_downloads', 'public.feature_enabled(''schools'')'),
      ('school_facilities', 'public.feature_enabled(''schools'')'),
      ('school_followers', 'public.feature_enabled(''schools'')'),
      ('school_learner_enrollment_events', 'public.feature_enabled(''schools'')'),
      ('school_learners', 'public.feature_enabled(''schools'')'),
      ('school_learning_approaches', 'public.feature_enabled(''schools'')'),
      ('school_member_appeals', 'public.feature_enabled(''schools'')'),
      ('school_member_restrictions', 'public.feature_enabled(''schools'')'),
      ('school_members', 'public.feature_enabled(''schools'')'),
      ('school_ratings', 'public.feature_enabled(''schools'')'),
      ('school_review_likes', 'public.feature_enabled(''schools'')'),
      ('school_review_replies', 'public.feature_enabled(''schools'')'),
      ('school_reviews', 'public.feature_enabled(''schools'')'),
      ('school_subjects', 'public.feature_enabled(''schools'')'),
      ('school_teacher_employments', 'public.feature_enabled(''schools'')'),
      ('school_teachers', 'public.feature_enabled(''schools'')'),
      ('school_uneb_results', 'public.feature_enabled(''schools'')'),
      ('school_updates', 'public.feature_enabled(''schools'')'),
      ('saved_schools', 'public.feature_enabled(''schools'')'),
      ('school_quizzes', 'public.feature_enabled(''schools'') AND CASE WHEN quiz_type = ''exam'' THEN public.feature_enabled(''exams'') ELSE public.feature_enabled(''assignments'') END'),
      ('school_quiz_attempts', 'public.school_quiz_availability(quiz_id)'),
      ('school_resources', 'public.feature_enabled(''schools'') AND CASE WHEN resource_type IN (''homework'',''holiday_package'',''assignment'') THEN public.feature_enabled(''assignments'') WHEN resource_type IN (''exam'',''quiz'') THEN public.feature_enabled(''exams'') ELSE public.feature_enabled(''library'') END'),
      ('school_media', 'public.feature_enabled(''schools'') AND (media_type <> ''video'' OR public.feature_enabled(''videos''))'),
      ('school_media_likes', 'public.school_media_availability(media_id)'),
      ('notifications', 'public.features_enabled(public.notification_feature_keys(related_type, type))')
    ) AS rules(table_name, availability_expression)
  LOOP
    expression := item.availability_expression;
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Feature availability', item.table_name);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO anon, authenticated USING (%s) WITH CHECK (%s)',
      'Feature availability', item.table_name, expression, expression
    );
  END LOOP;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'platform_features'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.platform_features;
  END IF;
END;
$$;