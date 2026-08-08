-- 1. Central authorization helper -------------------------------------------
CREATE OR REPLACE FUNCTION public.can_publish_for_school(_school_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _school_id IS NULL
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR (
      auth.uid() IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.schools s
        WHERE s.id = _school_id
          AND s.status = 'approved'
          AND COALESCE(s.is_active, false) = true
          AND (
            s.owner_id = auth.uid()
            OR EXISTS (
              SELECT 1 FROM public.school_members m
              WHERE m.school_id = s.id
                AND m.user_id = auth.uid()
                AND m.status = 'active'
                AND m.role IN ('owner','administrator','teacher','staff')
            )
            OR public.is_active_school_teacher(auth.uid(), s.id)
          )
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.school_education_level(_school_id uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT education_level FROM public.schools WHERE id = _school_id;
$$;

GRANT EXECUTE ON FUNCTION public.can_publish_for_school(uuid) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.school_education_level(uuid) TO authenticated, anon, service_role;

-- 2. Restrictive guards on school-linked content ------------------------------
DROP POLICY IF EXISTS "School content requires approved school authz" ON public.videos;
CREATE POLICY "School content requires approved school authz"
ON public.videos AS RESTRICTIVE FOR INSERT TO public
WITH CHECK (
  public.can_publish_for_school(school_id)
  AND public.can_publish_for_school(published_school_id)
);

DROP POLICY IF EXISTS "School content update requires approved school authz" ON public.videos;
CREATE POLICY "School content update requires approved school authz"
ON public.videos AS RESTRICTIVE FOR UPDATE TO public
USING (
  public.can_publish_for_school(school_id)
  AND public.can_publish_for_school(published_school_id)
)
WITH CHECK (
  public.can_publish_for_school(school_id)
  AND public.can_publish_for_school(published_school_id)
);

DROP POLICY IF EXISTS "School content requires approved school authz" ON public.resources;
CREATE POLICY "School content requires approved school authz"
ON public.resources AS RESTRICTIVE FOR INSERT TO public
WITH CHECK (public.can_publish_for_school(published_school_id));

DROP POLICY IF EXISTS "School content update requires approved school authz" ON public.resources;
CREATE POLICY "School content update requires approved school authz"
ON public.resources AS RESTRICTIVE FOR UPDATE TO public
USING (public.can_publish_for_school(published_school_id))
WITH CHECK (public.can_publish_for_school(published_school_id));

-- 3. Close approval gaps on school management tables --------------------------
DROP POLICY IF EXISTS "Owners or active teachers manage downloads" ON public.school_downloads;
CREATE POLICY "Approved school staff manage downloads"
ON public.school_downloads FOR ALL TO authenticated
USING (public.can_publish_for_school(school_id))
WITH CHECK (public.can_publish_for_school(school_id));

DROP POLICY IF EXISTS "School owners can manage reports" ON public.school_admin_reports;
CREATE POLICY "Approved school owners manage reports"
ON public.school_admin_reports FOR ALL TO authenticated
USING (public.can_manage_school(school_id) AND public.can_publish_for_school(school_id))
WITH CHECK (public.can_manage_school(school_id) AND public.can_publish_for_school(school_id));

DROP POLICY IF EXISTS "School owners can manage restrictions" ON public.school_member_restrictions;
CREATE POLICY "Approved school owners manage restrictions"
ON public.school_member_restrictions FOR ALL TO authenticated
USING (public.can_manage_school(school_id) AND public.can_publish_for_school(school_id))
WITH CHECK (public.can_manage_school(school_id) AND public.can_publish_for_school(school_id));

DROP POLICY IF EXISTS "ste_school_owner_write" ON public.school_teacher_employments;
CREATE POLICY "ste_school_owner_write"
ON public.school_teacher_employments FOR ALL TO authenticated
USING (public.can_manage_school(school_id))
WITH CHECK (public.can_manage_school(school_id) AND public.can_publish_for_school(school_id));

DROP POLICY IF EXISTS "Authenticated users can insert activity logs" ON public.school_activity_logs;
CREATE POLICY "School members insert activity logs"
ON public.school_activity_logs FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() IS NOT NULL
  AND (
    public.is_school_member(auth.uid(), school_id)
    OR public.can_manage_school(school_id)
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
);

-- 4. Education level isolation for school-owned content -----------------------
CREATE OR REPLACE FUNCTION public.enforce_resource_uploader_level()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_level text;
BEGIN
  -- School-owned resources always inherit the school's authoritative level.
  IF NEW.published_school_id IS NOT NULL THEN
    SELECT education_level INTO v_level
    FROM public.schools WHERE id = NEW.published_school_id;
    IF v_level IS NOT NULL THEN
      NEW.education_level := v_level;
      RETURN NEW;
    END IF;
  END IF;

  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT education_level INTO v_level
  FROM public.profiles WHERE id = auth.uid();

  IF v_level IS NULL THEN
    RAISE EXCEPTION 'Set your education level on your profile before uploading resources';
  END IF;

  NEW.education_level := v_level;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_school_resource_level()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_level text;
BEGIN
  SELECT education_level INTO v_level FROM public.schools WHERE id = NEW.school_id;
  IF v_level IS NOT NULL THEN
    NEW.education_level := v_level;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_school_resource_level_trg ON public.school_resources;
CREATE TRIGGER enforce_school_resource_level_trg
BEFORE INSERT OR UPDATE ON public.school_resources
FOR EACH ROW EXECUTE FUNCTION public.enforce_school_resource_level();

-- 5. Storage: fix broken folder checks and require approved schools -----------
DROP POLICY IF EXISTS "School owners upload school logos" ON storage.objects;
CREATE POLICY "School staff upload school logos"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'school-logos'
  AND public.can_publish_for_school(NULLIF((storage.foldername(name))[1], '')::uuid)
  AND (storage.foldername(name))[1] IS NOT NULL
);

DROP POLICY IF EXISTS "School owners upload school covers" ON storage.objects;
CREATE POLICY "School staff upload school covers"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'school-covers'
  AND public.can_publish_for_school(NULLIF((storage.foldername(name))[1], '')::uuid)
  AND (storage.foldername(name))[1] IS NOT NULL
);

DROP POLICY IF EXISTS "School owners upload admin photos" ON storage.objects;
CREATE POLICY "School staff upload admin photos"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'school-admin-photos'
  AND public.can_publish_for_school(NULLIF((storage.foldername(name))[1], '')::uuid)
  AND (storage.foldername(name))[1] IS NOT NULL
);

DROP POLICY IF EXISTS "School owners upload school media" ON storage.objects;
CREATE POLICY "School staff upload school media"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'school-media'
  AND public.can_publish_for_school(NULLIF((storage.foldername(name))[1], '')::uuid)
  AND (storage.foldername(name))[1] IS NOT NULL
);

DROP POLICY IF EXISTS "School staff can upload school resources" ON storage.objects;
CREATE POLICY "School staff can upload school resources"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'school-resources'
  AND public.can_publish_for_school(NULLIF((storage.foldername(name))[1], '')::uuid)
  AND (storage.foldername(name))[1] IS NOT NULL
);

DROP POLICY IF EXISTS "School staff can update school resources" ON storage.objects;
CREATE POLICY "School staff can update school resources"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'school-resources'
  AND public.can_publish_for_school(NULLIF((storage.foldername(name))[1], '')::uuid)
)
WITH CHECK (
  bucket_id = 'school-resources'
  AND public.can_publish_for_school(NULLIF((storage.foldername(name))[1], '')::uuid)
);

DROP POLICY IF EXISTS "School staff can delete school resources" ON storage.objects;
CREATE POLICY "School staff can delete school resources"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'school-resources'
  AND public.can_publish_for_school(NULLIF((storage.foldername(name))[1], '')::uuid)
);

-- School logo/cover/media/admin-photo maintenance for approved staff
DROP POLICY IF EXISTS "School staff manage school assets" ON storage.objects;
CREATE POLICY "School staff manage school assets"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id IN ('school-logos','school-covers','school-media','school-admin-photos')
  AND public.can_publish_for_school(NULLIF((storage.foldername(name))[1], '')::uuid)
)
WITH CHECK (
  bucket_id IN ('school-logos','school-covers','school-media','school-admin-photos')
  AND public.can_publish_for_school(NULLIF((storage.foldername(name))[1], '')::uuid)
);

DROP POLICY IF EXISTS "School staff delete school assets" ON storage.objects;
CREATE POLICY "School staff delete school assets"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id IN ('school-logos','school-covers','school-media','school-admin-photos')
  AND public.can_publish_for_school(NULLIF((storage.foldername(name))[1], '')::uuid)
);