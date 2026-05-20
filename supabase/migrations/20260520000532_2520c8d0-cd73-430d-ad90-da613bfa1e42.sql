
DROP POLICY IF EXISTS "Level isolation: schools" ON public.schools;
CREATE POLICY "Level isolation: schools"
ON public.schools
AS RESTRICTIVE
FOR SELECT
USING (
  auth.uid() IS NULL
  OR public.current_user_level() IS NULL
  OR education_level = public.current_user_level()
  OR public.current_user_level() = ANY(education_levels)
  OR owner_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

DROP POLICY IF EXISTS "Level isolation: resources" ON public.resources;
CREATE POLICY "Level isolation: resources"
ON public.resources
AS RESTRICTIVE
FOR SELECT
USING (
  auth.uid() IS NULL
  OR public.current_user_level() IS NULL
  OR education_level = public.current_user_level()
  OR uploader_id = auth.uid()
  OR uploaded_by_user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

DROP POLICY IF EXISTS "Level isolation: videos" ON public.videos;
CREATE POLICY "Level isolation: videos"
ON public.videos
AS RESTRICTIVE
FOR SELECT
USING (
  auth.uid() IS NULL
  OR public.current_user_level() IS NULL
  OR level = public.current_user_level()
  OR user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::app_role)
);
