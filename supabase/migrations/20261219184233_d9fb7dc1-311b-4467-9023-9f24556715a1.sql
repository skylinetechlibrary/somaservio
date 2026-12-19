CREATE OR REPLACE FUNCTION public.features_enabled(_keys text[])
RETURNS boolean
LANGUAGE sql
STABLE SECURITY INVOKER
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
STABLE SECURITY INVOKER
SET search_path TO 'public'
AS $$ SELECT public.features_enabled(ARRAY[_key]) $$;

CREATE OR REPLACE FUNCTION public.assert_features_enabled(_keys text[])
RETURNS void
LANGUAGE plpgsql
STABLE SECURITY INVOKER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.features_enabled(_keys) THEN
    RAISE EXCEPTION 'This feature is currently unavailable' USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.notification_feature_keys(_related_type text, _type text)
RETURNS text[]
LANGUAGE sql
IMMUTABLE SECURITY INVOKER
SET search_path TO 'public'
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
STABLE SECURITY INVOKER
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
STABLE SECURITY INVOKER
SET search_path TO 'public'
AS $$
  SELECT coalesce((
    SELECT public.feature_enabled('schools') AND
      (m.media_type <> 'video' OR public.feature_enabled('videos'))
    FROM public.school_media m WHERE m.id = _media_id
  ), false)
$$;

GRANT EXECUTE ON FUNCTION public.feature_enabled(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.features_enabled(text[]) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.assert_features_enabled(text[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.school_quiz_availability(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.school_media_availability(uuid) TO anon, authenticated, service_role;