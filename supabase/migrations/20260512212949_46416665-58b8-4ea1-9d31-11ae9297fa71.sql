
DROP POLICY IF EXISTS "Public can view non-sensitive exam board fields" ON public.exam_boards;
CREATE POLICY "Authenticated can view verified exam boards"
  ON public.exam_boards FOR SELECT TO authenticated
  USING (is_verified = true OR auth.uid() = user_id);

DROP POLICY IF EXISTS "Exam boards can upload exam files" ON storage.objects;
DROP POLICY IF EXISTS "Exam boards can update their exam files" ON storage.objects;
DROP POLICY IF EXISTS "Exam boards can delete their exam files" ON storage.objects;
DROP POLICY IF EXISTS "Exam boards can upload exam thumbnails" ON storage.objects;
DROP POLICY IF EXISTS "Exam boards can update their exam thumbnails" ON storage.objects;
DROP POLICY IF EXISTS "Exam boards can delete their exam thumbnails" ON storage.objects;

CREATE POLICY "Exam board owners can upload exam files"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id='exam-files' AND (auth.uid())::text=(storage.foldername(name))[1] AND public.has_role(auth.uid(),'exam_board'::app_role));
CREATE POLICY "Exam board owners can update their exam files"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id='exam-files' AND ((auth.uid())::text=(storage.foldername(name))[1] OR public.has_role(auth.uid(),'admin'::app_role)))
  WITH CHECK (bucket_id='exam-files' AND ((auth.uid())::text=(storage.foldername(name))[1] OR public.has_role(auth.uid(),'admin'::app_role)));
CREATE POLICY "Exam board owners can delete their exam files"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id='exam-files' AND ((auth.uid())::text=(storage.foldername(name))[1] OR public.has_role(auth.uid(),'admin'::app_role)));

CREATE POLICY "Exam board owners can upload exam thumbnails"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id='exam-thumbnails' AND (auth.uid())::text=(storage.foldername(name))[1] AND public.has_role(auth.uid(),'exam_board'::app_role));
CREATE POLICY "Exam board owners can update their exam thumbnails"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id='exam-thumbnails' AND ((auth.uid())::text=(storage.foldername(name))[1] OR public.has_role(auth.uid(),'admin'::app_role)))
  WITH CHECK (bucket_id='exam-thumbnails' AND ((auth.uid())::text=(storage.foldername(name))[1] OR public.has_role(auth.uid(),'admin'::app_role)));
CREATE POLICY "Exam board owners can delete their exam thumbnails"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id='exam-thumbnails' AND ((auth.uid())::text=(storage.foldername(name))[1] OR public.has_role(auth.uid(),'admin'::app_role)));

CREATE OR REPLACE VIEW public.school_teachers_public
WITH (security_invoker=on) AS
SELECT id, school_id, user_id, teacher_uid, full_name, subjects, class_ids, class_names,
       status, created_at, updated_at, photo_url, display_title
FROM public.school_teachers;

DROP POLICY IF EXISTS "Anyone can create video views" ON public.video_views;
CREATE POLICY "Authenticated users can create their own video views"
  ON public.video_views FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can upload to provider gallery" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their provider gallery" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete from provider gallery" ON storage.objects;
CREATE POLICY "Provider owners can upload to provider gallery"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id='provider-gallery' AND EXISTS (SELECT 1 FROM public.service_providers sp WHERE sp.id::text=(storage.foldername(name))[1] AND sp.user_id=auth.uid()));
CREATE POLICY "Provider owners can update their provider gallery"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id='provider-gallery' AND EXISTS (SELECT 1 FROM public.service_providers sp WHERE sp.id::text=(storage.foldername(name))[1] AND sp.user_id=auth.uid()));
CREATE POLICY "Provider owners can delete from provider gallery"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id='provider-gallery' AND EXISTS (SELECT 1 FROM public.service_providers sp WHERE sp.id::text=(storage.foldername(name))[1] AND sp.user_id=auth.uid()));

DROP POLICY IF EXISTS "School owners can upload resources" ON storage.objects;
DROP POLICY IF EXISTS "Owners can delete school resources" ON storage.objects;
CREATE POLICY "School staff can upload school resources"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id='school-resources' AND (
    public.has_role(auth.uid(),'admin'::app_role)
    OR EXISTS (SELECT 1 FROM public.schools s WHERE s.id::text=(storage.foldername(name))[1] AND s.owner_id=auth.uid())
    OR EXISTS (SELECT 1 FROM public.school_teachers st WHERE st.school_id::text=(storage.foldername(name))[1] AND st.user_id=auth.uid() AND st.status='active')
  ));
CREATE POLICY "School staff can update school resources"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id='school-resources' AND (
    public.has_role(auth.uid(),'admin'::app_role)
    OR EXISTS (SELECT 1 FROM public.schools s WHERE s.id::text=(storage.foldername(name))[1] AND s.owner_id=auth.uid())
    OR EXISTS (SELECT 1 FROM public.school_teachers st WHERE st.school_id::text=(storage.foldername(name))[1] AND st.user_id=auth.uid() AND st.status='active')
  ));
CREATE POLICY "School staff can delete school resources"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id='school-resources' AND (
    public.has_role(auth.uid(),'admin'::app_role)
    OR EXISTS (SELECT 1 FROM public.schools s WHERE s.id::text=(storage.foldername(name))[1] AND s.owner_id=auth.uid())
    OR EXISTS (SELECT 1 FROM public.school_teachers st WHERE st.school_id::text=(storage.foldername(name))[1] AND st.user_id=auth.uid() AND st.status='active')
  ));
