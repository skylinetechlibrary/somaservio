
DROP POLICY IF EXISTS "Authenticated users can view video views" ON public.video_views;

CREATE POLICY "View video views if self, owner, or admin"
ON public.video_views
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.videos v
    WHERE v.id = video_views.video_id AND v.user_id = auth.uid()
  )
  OR public.has_role(auth.uid(), 'admin'::app_role)
);
