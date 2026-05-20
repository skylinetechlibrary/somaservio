
-- 1. Helper: current user's education level
CREATE OR REPLACE FUNCTION public.current_user_level()
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT education_level FROM public.profiles WHERE id = auth.uid()
$$;

-- 2. Add level columns where missing
ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS education_level text,
  ADD COLUMN IF NOT EXISTS education_levels text[] DEFAULT '{}'::text[];

ALTER TABLE public.service_providers
  ADD COLUMN IF NOT EXISTS education_level text,
  ADD COLUMN IF NOT EXISTS education_levels text[] DEFAULT '{}'::text[];

ALTER TABLE public.provider_services
  ADD COLUMN IF NOT EXISTS education_level text,
  ADD COLUMN IF NOT EXISTS education_levels text[] DEFAULT '{}'::text[];

ALTER TABLE public.school_resources
  ADD COLUMN IF NOT EXISTS education_level text;

ALTER TABLE public.platform_communications
  ADD COLUMN IF NOT EXISTS education_level text,
  ADD COLUMN IF NOT EXISTS education_levels text[] DEFAULT '{}'::text[];

-- Indexes
CREATE INDEX IF NOT EXISTS idx_schools_education_level ON public.schools(education_level);
CREATE INDEX IF NOT EXISTS idx_schools_education_levels ON public.schools USING GIN(education_levels);
CREATE INDEX IF NOT EXISTS idx_service_providers_education_level ON public.service_providers(education_level);
CREATE INDEX IF NOT EXISTS idx_provider_services_education_level ON public.provider_services(education_level);
CREATE INDEX IF NOT EXISTS idx_school_resources_education_level ON public.school_resources(education_level);
CREATE INDEX IF NOT EXISTS idx_platform_communications_education_level ON public.platform_communications(education_level);
CREATE INDEX IF NOT EXISTS idx_resources_education_level ON public.resources(education_level);
CREATE INDEX IF NOT EXISTS idx_videos_level ON public.videos(level);
CREATE INDEX IF NOT EXISTS idx_exams_level ON public.exams(level);
CREATE INDEX IF NOT EXISTS idx_jobs_class_level ON public.jobs(class_level);

-- 3. Backfill schools from category
UPDATE public.schools
SET education_level = CASE category::text
  WHEN 'nursery'   THEN 'nursery'
  WHEN 'primary'   THEN 'primary'
  WHEN 'secondary' THEN 'secondary'
  ELSE education_level
END
WHERE education_level IS NULL AND category IS NOT NULL;

UPDATE public.schools
SET education_levels = ARRAY['nursery','primary','secondary']
WHERE category::text = 'mixed' AND (education_levels IS NULL OR education_levels = '{}'::text[]);

-- 4. Restrictive RLS policies enforcing level isolation for signed-in users.
-- Restrictive policies are AND-combined with existing permissive ones,
-- so owners/admins/anon still work; only the level check is added on top.

-- SCHOOLS
DROP POLICY IF EXISTS "Level isolation: schools" ON public.schools;
CREATE POLICY "Level isolation: schools"
ON public.schools
AS RESTRICTIVE
FOR SELECT
USING (
  auth.uid() IS NULL
  OR public.current_user_level() IS NULL
  OR education_level IS NULL
  OR education_level = public.current_user_level()
  OR public.current_user_level() = ANY(education_levels)
  OR owner_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

-- RESOURCES (library)
DROP POLICY IF EXISTS "Level isolation: resources" ON public.resources;
CREATE POLICY "Level isolation: resources"
ON public.resources
AS RESTRICTIVE
FOR SELECT
USING (
  auth.uid() IS NULL
  OR public.current_user_level() IS NULL
  OR education_level IS NULL
  OR education_level = public.current_user_level()
  OR uploader_id = auth.uid()
  OR uploaded_by_user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

-- VIDEOS (educational filtering happens client-side via `level`; restrictive only when level present)
DROP POLICY IF EXISTS "Level isolation: videos" ON public.videos;
CREATE POLICY "Level isolation: videos"
ON public.videos
AS RESTRICTIVE
FOR SELECT
USING (
  auth.uid() IS NULL
  OR public.current_user_level() IS NULL
  OR level IS NULL
  OR level = public.current_user_level()
  OR user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

-- EXAMS
DROP POLICY IF EXISTS "Level isolation: exams" ON public.exams;
CREATE POLICY "Level isolation: exams"
ON public.exams
AS RESTRICTIVE
FOR SELECT
USING (
  auth.uid() IS NULL
  OR public.current_user_level() IS NULL
  OR level IS NULL
  OR level = public.current_user_level()
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

-- SERVICE PROVIDERS
DROP POLICY IF EXISTS "Level isolation: service_providers" ON public.service_providers;
CREATE POLICY "Level isolation: service_providers"
ON public.service_providers
AS RESTRICTIVE
FOR SELECT
USING (
  auth.uid() IS NULL
  OR public.current_user_level() IS NULL
  OR education_level IS NULL
  OR education_level = public.current_user_level()
  OR public.current_user_level() = ANY(education_levels)
  OR user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

-- PROVIDER SERVICES
DROP POLICY IF EXISTS "Level isolation: provider_services" ON public.provider_services;
CREATE POLICY "Level isolation: provider_services"
ON public.provider_services
AS RESTRICTIVE
FOR SELECT
USING (
  auth.uid() IS NULL
  OR public.current_user_level() IS NULL
  OR education_level IS NULL
  OR education_level = public.current_user_level()
  OR public.current_user_level() = ANY(education_levels)
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

-- SCHOOL RESOURCES (per-school content; level is informational)
DROP POLICY IF EXISTS "Level isolation: school_resources" ON public.school_resources;
CREATE POLICY "Level isolation: school_resources"
ON public.school_resources
AS RESTRICTIVE
FOR SELECT
USING (
  auth.uid() IS NULL
  OR public.current_user_level() IS NULL
  OR education_level IS NULL
  OR education_level = public.current_user_level()
  OR teacher_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_resources.school_id AND s.owner_id = auth.uid())
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

-- PLATFORM COMMUNICATIONS
DROP POLICY IF EXISTS "Level isolation: platform_communications" ON public.platform_communications;
CREATE POLICY "Level isolation: platform_communications"
ON public.platform_communications
AS RESTRICTIVE
FOR SELECT
USING (
  auth.uid() IS NULL
  OR public.current_user_level() IS NULL
  OR education_level IS NULL
  OR education_level = public.current_user_level()
  OR public.current_user_level() = ANY(education_levels)
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

-- JOBS (uses class_level: nursery/primary/secondary/university or null/all)
DROP POLICY IF EXISTS "Level isolation: jobs" ON public.jobs;
CREATE POLICY "Level isolation: jobs"
ON public.jobs
AS RESTRICTIVE
FOR SELECT
USING (
  auth.uid() IS NULL
  OR public.current_user_level() IS NULL
  OR class_level IS NULL
  OR class_level = public.current_user_level()
  OR user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::app_role)
);
