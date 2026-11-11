-- Target audience for teacher assignments and exams: both, physical-only or online-only learners.
ALTER TABLE public.school_quizzes ADD COLUMN IF NOT EXISTS target_audience text NOT NULL DEFAULT 'all';
ALTER TABLE public.school_quizzes DROP CONSTRAINT IF EXISTS school_quizzes_target_audience_check;
ALTER TABLE public.school_quizzes ADD CONSTRAINT school_quizzes_target_audience_check
  CHECK (target_audience IN ('all', 'physical', 'online'));

-- Same class rules as learner_can_access_school_item, plus the learner's
-- enrollment type at that school must match the assessment's audience.
CREATE OR REPLACE FUNCTION public.learner_can_access_school_assessment(_school_id uuid, _class_id uuid, _class_name text, _audience text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.school_learners l
     WHERE l.school_id = _school_id
       AND l.auth_user_id = auth.uid()
       AND l.status = 'active'
       AND (coalesce(_audience, 'all') = 'all' OR l.learning_mode = _audience)
       AND (
         l.learning_mode = 'physical'
         OR (_class_id IS NOT NULL AND l.class_id = _class_id)
         OR (_class_name IS NOT NULL AND l.class_name IS NOT NULL
             AND public.normalize_class_label(_class_name) = public.normalize_class_label(l.class_name))
         OR (_class_id IS NOT NULL AND l.class_name IS NOT NULL AND EXISTS (
               SELECT 1 FROM public.school_classes c
                WHERE c.id = _class_id AND c.school_id = _school_id
                  AND public.normalize_class_label(c.name) = public.normalize_class_label(l.class_name)))
       )
  );
$$;

REVOKE EXECUTE ON FUNCTION public.learner_can_access_school_assessment(uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.learner_can_access_school_assessment(uuid, uuid, text, text) TO authenticated;

DROP POLICY IF EXISTS "Active quizzes visible to school learners" ON public.school_quizzes;
CREATE POLICY "Active quizzes visible to school learners" ON public.school_quizzes
  FOR SELECT
  USING (is_active = true AND public.learner_can_access_school_assessment(school_id, class_id, class_name, target_audience));

-- Learners can only submit attempts for assessments they are allowed to see.
DROP POLICY IF EXISTS "Attempts only for visible assessments" ON public.school_quiz_attempts;
CREATE POLICY "Attempts only for visible assessments" ON public.school_quiz_attempts
  AS RESTRICTIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.school_quizzes q WHERE q.id = school_quiz_attempts.quiz_id));