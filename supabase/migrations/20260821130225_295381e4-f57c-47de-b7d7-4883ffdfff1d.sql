
-- 1) Status setter for school-local teacher records (non-SOMA-account teachers)
CREATE OR REPLACE FUNCTION public.set_school_teacher_status(_teacher_id uuid, _status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_school uuid; v_user uuid;
BEGIN
  SELECT school_id, user_id INTO v_school, v_user
  FROM public.school_teachers WHERE id = _teacher_id;
  IF v_school IS NULL THEN RAISE EXCEPTION 'Teacher not found'; END IF;
  IF NOT (public.can_manage_school(v_school) OR public.has_role(auth.uid(), 'admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized to manage this school';
  END IF;
  IF _status NOT IN ('active','suspended','ended','left','retired') THEN
    RAISE EXCEPTION 'Invalid status %', _status;
  END IF;

  UPDATE public.school_teachers SET status = _status WHERE id = _teacher_id;

  IF v_user IS NOT NULL THEN
    UPDATE public.school_teacher_employments
       SET status = _status,
           ended_at = CASE WHEN _status IN ('ended','left','retired') THEN now() ELSE NULL END,
           updated_at = now()
     WHERE school_id = v_school AND user_id = v_user;

    UPDATE public.school_members
       SET status = CASE WHEN _status = 'active' THEN 'active'
                         WHEN _status = 'suspended' THEN 'suspended'
                         ELSE 'removed' END,
           updated_at = now()
     WHERE school_id = v_school AND user_id = v_user AND role = 'teacher';
  END IF;
END; $$;

-- 2) Backend guard: a school-local teacher record can only be deleted once ended
CREATE OR REPLACE FUNCTION public.guard_school_teacher_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN OLD; END IF;
  IF COALESCE(OLD.status, 'active') NOT IN ('ended','left','retired') THEN
    RAISE EXCEPTION 'End this teacher''s employment before removing them from the school';
  END IF;
  RETURN OLD;
END; $$;

DROP TRIGGER IF EXISTS trg_guard_school_teacher_delete ON public.school_teachers;
CREATE TRIGGER trg_guard_school_teacher_delete
BEFORE DELETE ON public.school_teachers
FOR EACH ROW EXECUTE FUNCTION public.guard_school_teacher_delete();

-- 3) Backend guard: a learner enrollment can only be deleted once ended
CREATE OR REPLACE FUNCTION public.guard_school_learner_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN OLD; END IF;
  IF COALESCE(OLD.status, 'active') NOT IN ('ended','left','graduated','rejected') THEN
    RAISE EXCEPTION 'End this learner''s enrollment before removing them from the school';
  END IF;
  RETURN OLD;
END; $$;

DROP TRIGGER IF EXISTS trg_guard_school_learner_delete ON public.school_learners;
CREATE TRIGGER trg_guard_school_learner_delete
BEFORE DELETE ON public.school_learners
FOR EACH ROW EXECUTE FUNCTION public.guard_school_learner_delete();

-- 4) Allow school managers to delete an employment row only after it has ended
CREATE OR REPLACE FUNCTION public.prevent_employment_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN OLD; END IF;
  IF public.can_manage_school(OLD.school_id)
     AND COALESCE(OLD.status,'active') IN ('ended','left','retired') THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'End this employment before removing it.';
END; $$;

-- 5) School-scoped removal RPCs (never touch the SOMA account or other schools)
CREATE OR REPLACE FUNCTION public.remove_teacher_from_school(_teacher_id uuid, _from_employment boolean DEFAULT false)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_school uuid; v_user uuid; v_status text;
BEGIN
  IF _from_employment THEN
    SELECT school_id, user_id, status INTO v_school, v_user, v_status
    FROM public.school_teacher_employments WHERE id = _teacher_id;
  ELSE
    SELECT school_id, user_id, status INTO v_school, v_user, v_status
    FROM public.school_teachers WHERE id = _teacher_id;
  END IF;

  IF v_school IS NULL THEN RAISE EXCEPTION 'Teacher not found'; END IF;
  IF NOT (public.can_manage_school(v_school) OR public.has_role(auth.uid(), 'admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized to manage this school';
  END IF;
  IF COALESCE(v_status,'active') NOT IN ('ended','left','retired') THEN
    RAISE EXCEPTION 'End this teacher''s employment before removing them from the school';
  END IF;

  IF v_user IS NOT NULL THEN
    DELETE FROM public.school_members
     WHERE school_id = v_school AND user_id = v_user AND role = 'teacher';
    DELETE FROM public.school_teacher_employments
     WHERE school_id = v_school AND user_id = v_user;
  END IF;

  IF _from_employment THEN
    DELETE FROM public.school_teacher_employments WHERE id = _teacher_id;
  ELSE
    DELETE FROM public.school_teachers WHERE id = _teacher_id;
  END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.remove_learner_from_school(_enrollment_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_school uuid; v_user uuid; v_status text;
BEGIN
  SELECT school_id, COALESCE(auth_user_id, user_id), status
    INTO v_school, v_user, v_status
  FROM public.school_learners WHERE id = _enrollment_id;

  IF v_school IS NULL THEN RAISE EXCEPTION 'Enrollment not found'; END IF;
  IF NOT (public.can_manage_school(v_school) OR public.has_role(auth.uid(), 'admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized to manage this school';
  END IF;
  IF COALESCE(v_status,'active') NOT IN ('ended','left','graduated','rejected') THEN
    RAISE EXCEPTION 'End this learner''s enrollment before removing them from the school';
  END IF;

  IF v_user IS NOT NULL THEN
    DELETE FROM public.school_members
     WHERE school_id = v_school AND user_id = v_user AND role = 'learner';
  END IF;

  DELETE FROM public.school_learners WHERE id = _enrollment_id;
END; $$;

GRANT EXECUTE ON FUNCTION public.set_school_teacher_status(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_teacher_from_school(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_learner_from_school(uuid) TO authenticated;
