CREATE OR REPLACE FUNCTION public.can_publish_after_school_approval(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1
    FROM public.schools s
    WHERE s.owner_id = _user_id
  )
  OR EXISTS (
    SELECT 1
    FROM public.schools s
    WHERE s.owner_id = _user_id
      AND s.status = 'approved'
      AND COALESCE(s.is_active, false) = true
  )
  OR public.has_role(_user_id, 'admin'::app_role)
$$;

CREATE OR REPLACE FUNCTION public.prevent_school_owner_self_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND auth.uid() = NEW.owner_id
     AND OLD.status IS DISTINCT FROM NEW.status
     AND NEW.status IN ('approved', 'suspended') THEN
    RAISE EXCEPTION 'School status can only be changed by an administrator';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_school_owner_self_approval_trg ON public.schools;
CREATE TRIGGER prevent_school_owner_self_approval_trg
BEFORE UPDATE OF status ON public.schools
FOR EACH ROW
EXECUTE FUNCTION public.prevent_school_owner_self_approval();

DO $$
DECLARE
  policy_record record;
BEGIN
  FOR policy_record IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'school_academic_calendar', 'school_academics', 'school_administration',
        'school_admission_requirements', 'school_classes', 'school_core_values',
        'school_departments', 'school_facilities', 'school_learning_approaches',
        'school_subjects', 'school_uneb_results'
      )
      AND cmd = 'ALL'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', policy_record.policyname, (
      SELECT tablename FROM pg_policies WHERE schemaname='public' AND policyname=policy_record.policyname LIMIT 1
    ));
  END LOOP;
END $$;

-- The DO block above cannot safely identify duplicate policy names across tables, so explicitly reset the known owner policies.
DROP POLICY IF EXISTS "Owners manage academic calendar" ON public.school_academic_calendar;
DROP POLICY IF EXISTS "School owners can manage academics" ON public.school_academics;
DROP POLICY IF EXISTS "School owners can manage administration" ON public.school_administration;
DROP POLICY IF EXISTS "Owners manage admission requirements" ON public.school_admission_requirements;
DROP POLICY IF EXISTS "School owners can manage classes" ON public.school_classes;
DROP POLICY IF EXISTS "Owners can manage school core values" ON public.school_core_values;
DROP POLICY IF EXISTS "Owners can manage school departments" ON public.school_departments;
DROP POLICY IF EXISTS "Owners manage facilities" ON public.school_facilities;
DROP POLICY IF EXISTS "Owners manage learning approaches" ON public.school_learning_approaches;
DROP POLICY IF EXISTS "Owners manage school subjects" ON public.school_subjects;
DROP POLICY IF EXISTS "Owners manage uneb results" ON public.school_uneb_results;

CREATE POLICY "Approved owners manage academic calendar"
ON public.school_academic_calendar
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_academic_calendar.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_academic_calendar.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Approved owners manage academics"
ON public.school_academics
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_academics.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_academics.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Approved owners manage administration"
ON public.school_administration
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_administration.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_administration.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Approved owners manage admission requirements"
ON public.school_admission_requirements
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_admission_requirements.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_admission_requirements.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Approved owners manage classes"
ON public.school_classes
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_classes.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_classes.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Approved owners manage core values"
ON public.school_core_values
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_core_values.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_core_values.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Approved owners manage departments"
ON public.school_departments
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_departments.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_departments.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Approved owners manage facilities"
ON public.school_facilities
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_facilities.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_facilities.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Approved owners manage learning approaches"
ON public.school_learning_approaches
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_learning_approaches.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_learning_approaches.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Approved owners manage subjects"
ON public.school_subjects
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_subjects.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_subjects.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Approved owners manage uneb results"
ON public.school_uneb_results
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_uneb_results.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_uneb_results.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "School owners can manage teachers" ON public.school_teachers;
CREATE POLICY "Approved owners manage teachers"
ON public.school_teachers
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_teachers.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_teachers.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "School owners can manage learners" ON public.school_learners;
CREATE POLICY "Approved owners manage learners"
ON public.school_learners
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_learners.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_learners.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "School owners can manage administrators" ON public.school_administrators;
DROP POLICY IF EXISTS "School owners can update administrators" ON public.school_administrators;
DROP POLICY IF EXISTS "School owners can delete administrators" ON public.school_administrators;
CREATE POLICY "Approved owners create administrators"
ON public.school_administrators
FOR INSERT
TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_administrators.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Approved owners update administrators"
ON public.school_administrators
FOR UPDATE
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_administrators.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_administrators.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Approved owners delete administrators"
ON public.school_administrators
FOR DELETE
TO authenticated
USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_administrators.school_id AND s.owner_id = auth.uid() AND s.status = 'approved' AND COALESCE(s.is_active, false) = true) OR public.has_role(auth.uid(), 'admin'::app_role));