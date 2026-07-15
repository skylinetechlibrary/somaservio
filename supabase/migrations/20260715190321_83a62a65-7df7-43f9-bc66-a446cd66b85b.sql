CREATE OR REPLACE FUNCTION public.can_publish_after_school_approval(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    _user_id IS NOT NULL
    AND (
      NOT EXISTS (
        SELECT 1
        FROM public.schools s
        WHERE s.owner_id = _user_id
      )
      OR EXISTS (
        SELECT 1
        FROM public.schools s
        WHERE s.owner_id = _user_id
          AND s.status = 'approved'
          AND s.is_active = true
      )
    )
$$;

GRANT EXECUTE ON FUNCTION public.can_publish_after_school_approval(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_publish_after_school_approval(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.prevent_non_admin_school_approval_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND NOT public.has_role(auth.uid(), 'admin'::app_role)
     AND OLD.owner_id = auth.uid()
     AND (
       NEW.status IS DISTINCT FROM OLD.status
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
     ) THEN
    RAISE EXCEPTION 'Only administrators can change school approval status';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_non_admin_school_approval_changes_trg ON public.schools;
CREATE TRIGGER prevent_non_admin_school_approval_changes_trg
BEFORE UPDATE ON public.schools
FOR EACH ROW
EXECUTE FUNCTION public.prevent_non_admin_school_approval_changes();

DROP POLICY IF EXISTS "Authenticated users can create resources" ON public.resources;
CREATE POLICY "Authenticated users can create resources"
ON public.resources
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = uploader_id
  AND public.can_publish_after_school_approval(auth.uid())
);

DROP POLICY IF EXISTS "Resource owners can update their uploads" ON public.resources;
CREATE POLICY "Resource owners can update their uploads"
ON public.resources
FOR UPDATE
TO authenticated
USING ((auth.uid() = uploader_id) OR (auth.uid() = uploaded_by_user_id))
WITH CHECK (
  ((auth.uid() = uploader_id) OR (auth.uid() = uploaded_by_user_id))
  AND public.can_publish_after_school_approval(auth.uid())
);

DROP POLICY IF EXISTS "Authenticated users can create videos" ON public.videos;
CREATE POLICY "Authenticated users can create videos"
ON public.videos
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND public.can_publish_after_school_approval(auth.uid())
);

DROP POLICY IF EXISTS "Users can update own videos" ON public.videos;
CREATE POLICY "Users can update own videos"
ON public.videos
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id
  AND public.can_publish_after_school_approval(auth.uid())
);

DROP POLICY IF EXISTS "Authenticated users can create jobs" ON public.jobs;
CREATE POLICY "Authenticated users can create jobs"
ON public.jobs
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND public.can_publish_after_school_approval(auth.uid())
);

DROP POLICY IF EXISTS "Users can update own jobs" ON public.jobs;
CREATE POLICY "Users can update own jobs"
ON public.jobs
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id
  AND public.can_publish_after_school_approval(auth.uid())
);

DROP POLICY IF EXISTS "Teachers can create live sessions" ON public.live_sessions;
CREATE POLICY "Teachers can create live sessions"
ON public.live_sessions
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = teacher_id
  AND public.can_publish_after_school_approval(auth.uid())
);

DROP POLICY IF EXISTS "Teachers can update their own live sessions" ON public.live_sessions;
CREATE POLICY "Teachers can update their own live sessions"
ON public.live_sessions
FOR UPDATE
TO authenticated
USING (auth.uid() = teacher_id)
WITH CHECK (
  auth.uid() = teacher_id
  AND public.can_publish_after_school_approval(auth.uid())
);

DROP POLICY IF EXISTS "School owners can insert school anthems" ON public.anthems;
CREATE POLICY "School owners can insert school anthems"
ON public.anthems
FOR INSERT
TO authenticated
WITH CHECK (
  category = 'school'
  AND uploader_id = auth.uid()
  AND public.can_publish_after_school_approval(auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.schools s
    WHERE s.owner_id = auth.uid()
      AND s.name = anthems.tribe_or_kingdom
      AND s.status = 'approved'
      AND s.is_active = true
  )
);

DROP POLICY IF EXISTS "School owners can update their school anthems" ON public.anthems;
CREATE POLICY "School owners can update their school anthems"
ON public.anthems
FOR UPDATE
TO authenticated
USING (
  category = 'school'
  AND EXISTS (
    SELECT 1
    FROM public.schools s
    WHERE s.owner_id = auth.uid()
      AND s.name = anthems.tribe_or_kingdom
      AND s.status = 'approved'
      AND s.is_active = true
  )
)
WITH CHECK (
  category = 'school'
  AND uploader_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.schools s
    WHERE s.owner_id = auth.uid()
      AND s.name = anthems.tribe_or_kingdom
      AND s.status = 'approved'
      AND s.is_active = true
  )
);

DROP POLICY IF EXISTS "School owners can manage updates" ON public.school_updates;
CREATE POLICY "School owners can manage updates"
ON public.school_updates
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.schools s
    WHERE s.id = school_updates.school_id
      AND s.owner_id = auth.uid()
      AND s.status = 'approved'
      AND s.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.schools s
    WHERE s.id = school_updates.school_id
      AND s.owner_id = auth.uid()
      AND s.status = 'approved'
      AND s.is_active = true
  )
);

DROP POLICY IF EXISTS "School owners can manage media" ON public.school_media;
CREATE POLICY "School owners can manage media"
ON public.school_media
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.schools s
    WHERE s.id = school_media.school_id
      AND s.owner_id = auth.uid()
      AND s.status = 'approved'
      AND s.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.schools s
    WHERE s.id = school_media.school_id
      AND s.owner_id = auth.uid()
      AND s.status = 'approved'
      AND s.is_active = true
  )
);

DROP POLICY IF EXISTS "School owners manage resources" ON public.school_resources;
CREATE POLICY "School owners manage resources"
ON public.school_resources
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.schools s
    WHERE s.id = school_resources.school_id
      AND s.status = 'approved'
      AND s.is_active = true
      AND (
        s.owner_id = auth.uid()
        OR school_resources.teacher_id = auth.uid()
      )
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.schools s
    WHERE s.id = school_resources.school_id
      AND s.status = 'approved'
      AND s.is_active = true
      AND (
        s.owner_id = auth.uid()
        OR school_resources.teacher_id = auth.uid()
      )
  )
);

DROP POLICY IF EXISTS "School owners can manage quizzes" ON public.school_quizzes;
CREATE POLICY "School owners can manage quizzes"
ON public.school_quizzes
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.schools s
    WHERE s.id = school_quizzes.school_id
      AND s.owner_id = auth.uid()
      AND s.status = 'approved'
      AND s.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.schools s
    WHERE s.id = school_quizzes.school_id
      AND s.owner_id = auth.uid()
      AND s.status = 'approved'
      AND s.is_active = true
  )
);