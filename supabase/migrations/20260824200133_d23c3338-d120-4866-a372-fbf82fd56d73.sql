CREATE TABLE IF NOT EXISTS public.platform_features (
  key text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT true,
  label text,
  description text,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.platform_features TO anon;
GRANT SELECT ON public.platform_features TO authenticated;
GRANT ALL ON public.platform_features TO service_role;

ALTER TABLE public.platform_features ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Platform features are readable by everyone" ON public.platform_features;
CREATE POLICY "Platform features are readable by everyone"
  ON public.platform_features FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Only admins manage platform features" ON public.platform_features;
CREATE POLICY "Only admins manage platform features"
  ON public.platform_features FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

DROP TRIGGER IF EXISTS platform_features_touch ON public.platform_features;
CREATE TRIGGER platform_features_touch BEFORE UPDATE ON public.platform_features
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.platform_features (key, enabled, label, description)
VALUES ('courses', true, 'Courses Module', 'Course marketplace, creation, enrollment and learning experience')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.feature_enabled(_key text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE((SELECT enabled FROM public.platform_features WHERE key = _key), true)
$$;

GRANT EXECUTE ON FUNCTION public.feature_enabled(text) TO anon, authenticated, service_role;

-- Public visibility of courses now respects the platform switch.
CREATE OR REPLACE FUNCTION public.course_is_public(_course_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.feature_enabled('courses') AND EXISTS (
    SELECT 1 FROM public.courses c
    LEFT JOIN public.schools s ON s.id = c.school_id
    WHERE c.id = _course_id
      AND c.status = 'published'
      AND (c.school_id IS NULL OR (s.status = 'approved' AND s.is_active IS NOT FALSE))
  )
$$;

DROP POLICY IF EXISTS "Published courses are public" ON public.courses;
CREATE POLICY "Published courses are public"
  ON public.courses FOR SELECT
  USING (
    public.feature_enabled('courses')
    AND status = 'published'
    AND (school_id IS NULL OR EXISTS (
      SELECT 1 FROM public.schools s
      WHERE s.id = courses.school_id AND s.status = 'approved' AND s.is_active IS NOT FALSE
    ))
  );

-- Creation and management operations are blocked while the module is off.
DROP POLICY IF EXISTS "Authorized creators insert courses" ON public.courses;
CREATE POLICY "Authorized creators insert courses"
  ON public.courses FOR INSERT TO authenticated
  WITH CHECK (
    public.feature_enabled('courses')
    AND owner_id = auth.uid()
    AND public.can_upload_content(auth.uid())
    AND (school_id IS NULL OR public.can_publish_for_school(school_id))
  );

DROP POLICY IF EXISTS "Owners and school managers update courses" ON public.courses;
CREATE POLICY "Owners and school managers update courses"
  ON public.courses FOR UPDATE TO authenticated
  USING (
    owner_id = auth.uid()
    OR (school_id IS NOT NULL AND public.can_publish_for_school(school_id))
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
  WITH CHECK (
    public.feature_enabled('courses')
    AND (
      owner_id = auth.uid()
      OR (school_id IS NOT NULL AND public.can_publish_for_school(school_id))
      OR public.has_role(auth.uid(), 'admin'::app_role)
    )
    AND (school_id IS NULL OR public.can_publish_for_school(school_id))
  );

DROP POLICY IF EXISTS "Managers write course modules" ON public.course_modules;
CREATE POLICY "Managers write course modules"
  ON public.course_modules FOR ALL TO authenticated
  USING (public.can_manage_course(course_id))
  WITH CHECK (public.feature_enabled('courses') AND public.can_manage_course(course_id));

DROP POLICY IF EXISTS "Managers write lessons" ON public.course_lessons;
CREATE POLICY "Managers write lessons"
  ON public.course_lessons FOR ALL TO authenticated
  USING (public.can_manage_course(course_id))
  WITH CHECK (public.feature_enabled('courses') AND public.can_manage_course(course_id));