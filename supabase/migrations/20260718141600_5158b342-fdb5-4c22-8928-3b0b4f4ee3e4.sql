
-- Milestone 6: RLS
DROP POLICY IF EXISTS "School owners can manage media" ON public.school_media;
CREATE POLICY "Owners or active teachers manage media" ON public.school_media
  FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_media.school_id AND s.status='approved' AND COALESCE(s.is_active,false)=true AND (s.owner_id = auth.uid() OR public.is_active_school_teacher(auth.uid(), s.id)))
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_media.school_id AND s.status='approved' AND COALESCE(s.is_active,false)=true AND (s.owner_id = auth.uid() OR public.is_active_school_teacher(auth.uid(), s.id)))
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );

DROP POLICY IF EXISTS "School owners can manage updates" ON public.school_updates;
CREATE POLICY "Owners or active teachers manage updates" ON public.school_updates
  FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_updates.school_id AND s.status='approved' AND COALESCE(s.is_active,false)=true AND (s.owner_id = auth.uid() OR public.is_active_school_teacher(auth.uid(), s.id)))
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_updates.school_id AND s.status='approved' AND COALESCE(s.is_active,false)=true AND (s.owner_id = auth.uid() OR public.is_active_school_teacher(auth.uid(), s.id)))
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );

DROP POLICY IF EXISTS "Owners manage downloads" ON public.school_downloads;
CREATE POLICY "Owners or active teachers manage downloads" ON public.school_downloads
  FOR ALL
  USING (
    public.is_school_owner(school_id, auth.uid())
    OR public.is_active_school_teacher(auth.uid(), school_id)
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
  WITH CHECK (
    public.is_school_owner(school_id, auth.uid())
    OR public.is_active_school_teacher(auth.uid(), school_id)
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );

DROP POLICY IF EXISTS "School owners manage resources" ON public.school_resources;
CREATE POLICY "Owners or active teachers manage school resources" ON public.school_resources
  FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_resources.school_id AND s.status='approved' AND COALESCE(s.is_active,false)=true AND (
      s.owner_id = auth.uid() OR public.is_active_school_teacher(auth.uid(), s.id)
    ))
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_resources.school_id AND s.status='approved' AND COALESCE(s.is_active,false)=true AND (
      s.owner_id = auth.uid() OR public.is_active_school_teacher(auth.uid(), s.id)
    ))
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='videos' AND column_name='published_school_id') THEN
    EXECUTE 'DROP POLICY IF EXISTS "School staff manage school videos" ON public.videos';
    EXECUTE $p$CREATE POLICY "School staff manage school videos" ON public.videos FOR UPDATE
      USING (published_school_id IS NOT NULL AND (public.is_school_owner(published_school_id, auth.uid()) OR public.is_active_school_teacher(auth.uid(), published_school_id)))
      WITH CHECK (published_school_id IS NOT NULL AND (public.is_school_owner(published_school_id, auth.uid()) OR public.is_active_school_teacher(auth.uid(), published_school_id)))$p$;
    EXECUTE 'DROP POLICY IF EXISTS "School staff delete school videos" ON public.videos';
    EXECUTE $p$CREATE POLICY "School staff delete school videos" ON public.videos FOR DELETE
      USING (published_school_id IS NOT NULL AND (public.is_school_owner(published_school_id, auth.uid()) OR public.is_active_school_teacher(auth.uid(), published_school_id)))$p$;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='resources' AND column_name='published_school_id') THEN
    EXECUTE 'DROP POLICY IF EXISTS "School staff manage school resources rows" ON public.resources';
    EXECUTE $p$CREATE POLICY "School staff manage school resources rows" ON public.resources FOR UPDATE
      USING (published_school_id IS NOT NULL AND (public.is_school_owner(published_school_id, auth.uid()) OR public.is_active_school_teacher(auth.uid(), published_school_id)))
      WITH CHECK (published_school_id IS NOT NULL AND (public.is_school_owner(published_school_id, auth.uid()) OR public.is_active_school_teacher(auth.uid(), published_school_id)))$p$;
    EXECUTE 'DROP POLICY IF EXISTS "School staff delete school resources rows" ON public.resources';
    EXECUTE $p$CREATE POLICY "School staff delete school resources rows" ON public.resources FOR DELETE
      USING (published_school_id IS NOT NULL AND (public.is_school_owner(published_school_id, auth.uid()) OR public.is_active_school_teacher(auth.uid(), published_school_id)))$p$;
  END IF;
END $$;

-- Milestone 7: backfill legacy school_teachers -> employments
INSERT INTO public.school_teacher_employments (school_id, user_id, status, role_title, subjects, started_at)
SELECT st.school_id, st.user_id, 'active', NULLIF(st.display_title, ''), st.subjects, COALESCE(st.created_at, now())
FROM public.school_teachers st
WHERE st.user_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.school_teacher_employments e WHERE e.school_id = st.school_id AND e.user_id = st.user_id);

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='videos' AND column_name='owner_user_id') THEN
    EXECUTE 'UPDATE public.videos SET owner_user_id = user_id WHERE owner_user_id IS NULL AND user_id IS NOT NULL';
    EXECUTE $q$UPDATE public.videos SET published_as = COALESCE(published_as, 'user') WHERE published_as IS NULL$q$;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='resources' AND column_name='owner_user_id') THEN
    EXECUTE 'UPDATE public.resources SET owner_user_id = COALESCE(uploader_id, uploaded_by_user_id) WHERE owner_user_id IS NULL';
    EXECUTE $q$UPDATE public.resources SET published_as = COALESCE(published_as, 'user') WHERE published_as IS NULL$q$;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='school_media' AND column_name='owner_user_id') THEN
    EXECUTE 'UPDATE public.school_media sm SET owner_user_id = (SELECT s.owner_id FROM public.schools s WHERE s.id = sm.school_id) WHERE owner_user_id IS NULL';
  END IF;
END $$;
