ALTER TABLE public.school_quizzes
  ADD COLUMN IF NOT EXISTS assessment_format text NOT NULL DEFAULT 'mcq',
  ADD COLUMN IF NOT EXISTS instructions text,
  ADD COLUMN IF NOT EXISTS attachment_path text,
  ADD COLUMN IF NOT EXISTS attachment_name text,
  ADD COLUMN IF NOT EXISTS due_at timestamptz;

CREATE OR REPLACE FUNCTION public.normalize_class_label(_label text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE t text := lower(coalesce(_label, ''));
BEGIN
  t := regexp_replace(t, '\mprimary\M', 'p', 'g');
  t := regexp_replace(t, '\msenior\M', 's', 'g');
  t := regexp_replace(t, '\mone\M', '1', 'g');
  t := regexp_replace(t, '\mtwo\M', '2', 'g');
  t := regexp_replace(t, '\mthree\M', '3', 'g');
  t := regexp_replace(t, '\mfour\M', '4', 'g');
  t := regexp_replace(t, '\mfive\M', '5', 'g');
  t := regexp_replace(t, '\msix\M', '6', 'g');
  t := regexp_replace(t, '\mseven\M', '7', 'g');
  RETURN regexp_replace(t, '[^a-z0-9]', '', 'g');
END;
$$;

CREATE OR REPLACE FUNCTION public.is_school_teacher_any(_user_id uuid, _school_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _user_id IS NOT NULL AND (
    EXISTS (SELECT 1 FROM public.school_teacher_employments e
            WHERE e.user_id = _user_id AND e.school_id = _school_id AND e.status = 'active')
    OR EXISTS (SELECT 1 FROM public.school_teachers t
               WHERE t.user_id = _user_id AND t.school_id = _school_id AND coalesce(t.status, 'active') = 'active')
  );
$$;

CREATE OR REPLACE FUNCTION public.teacher_assigned_class_keys(_user_id uuid, _school_id uuid)
RETURNS text[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(array_agg(DISTINCT k) FILTER (WHERE k <> ''), '{}'::text[]) FROM (
    SELECT public.normalize_class_label(x) AS k
      FROM public.school_teacher_employments e, unnest(e.class_names) AS x
     WHERE e.user_id = _user_id AND e.school_id = _school_id AND e.status = 'active'
    UNION ALL
    SELECT public.normalize_class_label(x)
      FROM public.school_teachers t, unnest(t.class_names) AS x
     WHERE t.user_id = _user_id AND t.school_id = _school_id AND coalesce(t.status, 'active') = 'active'
    UNION ALL
    SELECT public.normalize_class_label(c.name)
      FROM public.school_teachers t
      JOIN public.school_classes c ON c.school_id = t.school_id AND c.id::text = ANY (t.class_ids::text[])
     WHERE t.user_id = _user_id AND t.school_id = _school_id AND coalesce(t.status, 'active') = 'active'
  ) s;
$$;

CREATE OR REPLACE FUNCTION public.get_teacher_learners(_school_id uuid)
RETURNS TABLE(
  id uuid, full_name text, learner_uid text, class_id uuid, class_name text,
  stream text, level text, gender text, status text, auth_user_id uuid, user_id uuid, created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  _uid uuid := auth.uid();
  _keys text[];
BEGIN
  IF _uid IS NULL OR NOT public.is_school_teacher_any(_uid, _school_id) THEN
    RETURN;
  END IF;
  _keys := public.teacher_assigned_class_keys(_uid, _school_id);
  RETURN QUERY
    SELECT l.id, l.full_name, l.learner_uid, l.class_id, coalesce(l.class_name, c.name),
           l.stream, l.level, l.gender, l.status, l.auth_user_id, l.user_id, l.created_at
      FROM public.school_learners l
      LEFT JOIN public.school_classes c ON c.id = l.class_id
     WHERE l.school_id = _school_id
       AND l.status = 'active'
       AND (
         cardinality(_keys) = 0
         OR public.normalize_class_label(l.class_name) = ANY (_keys)
         OR public.normalize_class_label(c.name) = ANY (_keys)
       )
     ORDER BY l.full_name;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_teacher_learners(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_teacher_learners(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.teacher_assigned_class_keys(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.teacher_assigned_class_keys(uuid, uuid) TO authenticated;

CREATE POLICY "Teachers manage own school quizzes"
ON public.school_quizzes
FOR ALL
TO authenticated
USING (teacher_id = auth.uid() AND public.is_school_teacher_any(auth.uid(), school_id))
WITH CHECK (
  teacher_id = auth.uid()
  AND public.is_school_teacher_any(auth.uid(), school_id)
  AND EXISTS (
    SELECT 1 FROM public.schools s
     WHERE s.id = school_quizzes.school_id AND s.status = 'approved' AND coalesce(s.is_active, false) = true
  )
);

CREATE POLICY "Teachers view attempts on own quizzes"
ON public.school_quiz_attempts
FOR SELECT
TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.school_quizzes q
   WHERE q.id = school_quiz_attempts.quiz_id AND q.teacher_id = auth.uid()
));

CREATE POLICY "Teachers mark attempts on own quizzes"
ON public.school_quiz_attempts
FOR UPDATE
TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.school_quizzes q
   WHERE q.id = school_quiz_attempts.quiz_id AND q.teacher_id = auth.uid()
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.school_quizzes q
   WHERE q.id = school_quiz_attempts.quiz_id AND q.teacher_id = auth.uid()
));