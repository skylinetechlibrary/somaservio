
-- ============ COURSES MARKETPLACE V2 ============

CREATE TABLE public.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  school_id uuid REFERENCES public.schools(id) ON DELETE CASCADE,
  course_type text NOT NULL DEFAULT 'academic',
  -- academic taxonomy (relational, never free text)
  country_id uuid REFERENCES public.countries(id),
  curriculum_id uuid REFERENCES public.curricula(id),
  education_level text REFERENCES public.education_levels(id),
  curriculum_class_id uuid REFERENCES public.curriculum_classes(id),
  curriculum_subject_id uuid REFERENCES public.curriculum_subjects(id),
  -- professional taxonomy
  industry text,
  skill text,
  outcome text,
  difficulty text DEFAULT 'beginner',
  -- basics
  title text NOT NULL,
  subtitle text,
  description text,
  cover_url text,
  promo_video_url text,
  language text DEFAULT 'English',
  target_audience text,
  -- commerce (V1 = demo payments only)
  price numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'UGX',
  -- lifecycle
  status text NOT NULL DEFAULT 'draft',
  completion_threshold integer NOT NULL DEFAULT 100,
  rating_avg numeric NOT NULL DEFAULT 0,
  rating_count integer NOT NULL DEFAULT 0,
  enrollment_count integer NOT NULL DEFAULT 0,
  view_count integer NOT NULL DEFAULT 0,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT courses_type_chk CHECK (course_type IN ('academic','professional','vocational','creative','career')),
  CONSTRAINT courses_status_chk CHECK (status IN ('draft','pending_review','published','archived')),
  CONSTRAINT courses_price_chk CHECK (price >= 0)
);
CREATE INDEX idx_courses_owner ON public.courses(owner_id);
CREATE INDEX idx_courses_school ON public.courses(school_id);
CREATE INDEX idx_courses_discovery ON public.courses(status, course_type, country_id, curriculum_id, education_level);

CREATE TABLE public.course_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_course_modules_course ON public.course_modules(course_id, position);

CREATE TABLE public.course_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  module_id uuid REFERENCES public.course_modules(id) ON DELETE CASCADE,
  title text NOT NULL,
  lesson_type text NOT NULL DEFAULT 'video',
  content_text text,
  file_path text,
  file_type text,
  video_url text,
  live_session_id uuid REFERENCES public.live_sessions(id) ON DELETE SET NULL,
  duration_seconds integer DEFAULT 0,
  is_preview boolean NOT NULL DEFAULT false,
  is_required boolean NOT NULL DEFAULT true,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_lessons_type_chk CHECK (lesson_type IN ('video','pdf','audio','text','quiz','assignment','live','resource'))
);
CREATE INDEX idx_course_lessons_course ON public.course_lessons(course_id, position);

CREATE TABLE public.course_quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_id uuid REFERENCES public.course_lessons(id) ON DELETE CASCADE,
  title text NOT NULL,
  instructions text,
  pass_score integer NOT NULL DEFAULT 50,
  is_final boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_course_quizzes_course ON public.course_quizzes(course_id);

CREATE TABLE public.course_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid NOT NULL REFERENCES public.course_quizzes(id) ON DELETE CASCADE,
  question text NOT NULL,
  question_type text NOT NULL DEFAULT 'multiple_choice',
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  correct_answer text,
  points integer NOT NULL DEFAULT 1,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_questions_type_chk CHECK (question_type IN ('multiple_choice','true_false','short_answer'))
);
CREATE INDEX idx_course_questions_quiz ON public.course_questions(quiz_id, position);

CREATE TABLE public.course_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  learner_id uuid NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'UGX',
  status text NOT NULL DEFAULT 'pending',
  reference text NOT NULL DEFAULT ('DEMO-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_orders_status_chk CHECK (status IN ('pending','paid','failed','cancelled'))
);
CREATE INDEX idx_course_orders_learner ON public.course_orders(learner_id, course_id);

CREATE TABLE public.course_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.course_orders(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  learner_id uuid NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'UGX',
  provider text NOT NULL DEFAULT 'demo',
  status text NOT NULL DEFAULT 'succeeded',
  is_demo boolean NOT NULL DEFAULT true,
  verified_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_course_payments_learner ON public.course_payments(learner_id);

CREATE TABLE public.course_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  learner_id uuid NOT NULL,
  order_id uuid REFERENCES public.course_orders(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active',
  progress_percent integer NOT NULL DEFAULT 0,
  last_lesson_id uuid REFERENCES public.course_lessons(id) ON DELETE SET NULL,
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, learner_id),
  CONSTRAINT course_enrollments_status_chk CHECK (status IN ('active','completed','revoked'))
);
CREATE INDEX idx_course_enrollments_learner ON public.course_enrollments(learner_id);

CREATE TABLE public.course_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.course_lessons(id) ON DELETE CASCADE,
  learner_id uuid NOT NULL,
  watched_seconds integer NOT NULL DEFAULT 0,
  completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lesson_id, learner_id)
);
CREATE INDEX idx_course_progress_learner ON public.course_progress(learner_id, course_id);

CREATE TABLE public.course_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_id uuid REFERENCES public.course_lessons(id) ON DELETE CASCADE,
  quiz_id uuid REFERENCES public.course_quizzes(id) ON DELETE CASCADE,
  learner_id uuid NOT NULL,
  submission_type text NOT NULL DEFAULT 'quiz',
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  file_path text,
  score numeric,
  max_score numeric,
  passed boolean,
  feedback text,
  graded_by uuid,
  graded_at timestamptz,
  status text NOT NULL DEFAULT 'submitted',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_submissions_type_chk CHECK (submission_type IN ('quiz','assignment')),
  CONSTRAINT course_submissions_status_chk CHECK (status IN ('submitted','graded','returned'))
);
CREATE INDEX idx_course_submissions_course ON public.course_submissions(course_id, learner_id);

CREATE TABLE public.course_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  learner_id uuid NOT NULL,
  certificate_code text NOT NULL UNIQUE,
  learner_name text,
  course_title text,
  instructor_name text,
  country_name text,
  curriculum_name text,
  issued_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, learner_id)
);

CREATE TABLE public.course_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  learner_id uuid NOT NULL,
  rating integer NOT NULL,
  review text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, learner_id),
  CONSTRAINT course_reviews_rating_chk CHECK (rating BETWEEN 1 AND 5)
);

-- ============ GRANTS ============
GRANT SELECT ON public.courses TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.courses TO authenticated;
GRANT ALL ON public.courses TO service_role;

GRANT SELECT ON public.course_modules TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_modules TO authenticated;
GRANT ALL ON public.course_modules TO service_role;

GRANT SELECT ON public.course_lessons TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_lessons TO authenticated;
GRANT ALL ON public.course_lessons TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_quizzes TO authenticated;
GRANT ALL ON public.course_quizzes TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_questions TO authenticated;
GRANT ALL ON public.course_questions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_orders TO authenticated;
GRANT ALL ON public.course_orders TO service_role;
GRANT SELECT ON public.course_payments TO authenticated;
GRANT ALL ON public.course_payments TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_enrollments TO authenticated;
GRANT ALL ON public.course_enrollments TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_progress TO authenticated;
GRANT ALL ON public.course_progress TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_submissions TO authenticated;
GRANT ALL ON public.course_submissions TO service_role;
GRANT SELECT ON public.course_certificates TO anon;
GRANT SELECT ON public.course_certificates TO authenticated;
GRANT ALL ON public.course_certificates TO service_role;
GRANT SELECT ON public.course_reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_reviews TO authenticated;
GRANT ALL ON public.course_reviews TO service_role;

-- ============ HELPERS ============
CREATE OR REPLACE FUNCTION public.course_is_public(_course_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.courses c
    LEFT JOIN public.schools s ON s.id = c.school_id
    WHERE c.id = _course_id
      AND c.status = 'published'
      AND (c.school_id IS NULL OR (s.status = 'approved' AND s.is_active IS NOT FALSE))
  )
$$;

CREATE OR REPLACE FUNCTION public.can_manage_course(_course_id uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c record; uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RETURN false; END IF;
  SELECT owner_id, school_id INTO c FROM public.courses WHERE id = _course_id;
  IF NOT FOUND THEN RETURN false; END IF;
  IF c.owner_id = uid THEN RETURN true; END IF;
  IF c.school_id IS NOT NULL AND public.can_publish_for_school(c.school_id) THEN RETURN true; END IF;
  RETURN public.has_role(uid, 'admin');
END;
$$;

CREATE OR REPLACE FUNCTION public.is_enrolled_in_course(_course_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.course_enrollments e
    WHERE e.course_id = _course_id AND e.learner_id = auth.uid() AND e.status <> 'revoked'
  )
$$;

CREATE OR REPLACE FUNCTION public.course_lesson_readable(_course_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.can_manage_course(_course_id)
      OR public.is_enrolled_in_course(_course_id)
      OR EXISTS (SELECT 1 FROM public.courses c WHERE c.id = _course_id AND c.price = 0 AND public.course_is_public(_course_id))
$$;

REVOKE EXECUTE ON FUNCTION public.can_manage_course(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_enrolled_in_course(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_manage_course(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_enrolled_in_course(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.course_is_public(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.course_lesson_readable(uuid) TO anon, authenticated, service_role;

-- ============ INTEGRITY TRIGGER ============
CREATE OR REPLACE FUNCTION public.validate_course_taxonomy()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_school_country uuid; v_cur_country uuid; v_class_cur uuid; v_class_level text; v_subj_cur uuid; v_subj_class uuid;
BEGIN
  IF NEW.school_id IS NOT NULL THEN
    SELECT country_id INTO v_school_country FROM public.schools WHERE id = NEW.school_id;
    IF v_school_country IS NOT NULL THEN
      IF NEW.country_id IS NULL THEN NEW.country_id := v_school_country;
      ELSIF NEW.country_id <> v_school_country THEN
        RAISE EXCEPTION 'A school course must use the school''s country';
      END IF;
    END IF;
  END IF;

  IF NEW.course_type = 'academic' THEN
    IF NEW.country_id IS NULL OR NEW.curriculum_id IS NULL OR NEW.education_level IS NULL
       OR NEW.curriculum_class_id IS NULL OR NEW.curriculum_subject_id IS NULL THEN
      RAISE EXCEPTION 'Academic courses require country, curriculum, education level, class and subject';
    END IF;

    SELECT country_id INTO v_cur_country FROM public.curricula WHERE id = NEW.curriculum_id;
    IF v_cur_country IS DISTINCT FROM NEW.country_id THEN
      RAISE EXCEPTION 'Curriculum does not belong to the selected country';
    END IF;

    SELECT curriculum_id, education_level INTO v_class_cur, v_class_level
      FROM public.curriculum_classes WHERE id = NEW.curriculum_class_id;
    IF v_class_cur IS DISTINCT FROM NEW.curriculum_id THEN
      RAISE EXCEPTION 'Class does not belong to the selected curriculum';
    END IF;
    IF v_class_level IS DISTINCT FROM NEW.education_level THEN
      RAISE EXCEPTION 'Class does not belong to the selected education level';
    END IF;

    SELECT curriculum_id, curriculum_class_id INTO v_subj_cur, v_subj_class
      FROM public.curriculum_subjects WHERE id = NEW.curriculum_subject_id;
    IF v_subj_cur IS DISTINCT FROM NEW.curriculum_id OR v_subj_class IS DISTINCT FROM NEW.curriculum_class_id THEN
      RAISE EXCEPTION 'Subject does not belong to the selected curriculum class';
    END IF;
  END IF;

  IF NEW.status = 'published' AND NEW.published_at IS NULL THEN NEW.published_at := now(); END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_course_taxonomy
BEFORE INSERT OR UPDATE ON public.courses
FOR EACH ROW EXECUTE FUNCTION public.validate_course_taxonomy();

CREATE OR REPLACE FUNCTION public.course_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END; $$;

CREATE TRIGGER trg_course_modules_touch BEFORE UPDATE ON public.course_modules FOR EACH ROW EXECUTE FUNCTION public.course_touch_updated_at();
CREATE TRIGGER trg_course_lessons_touch BEFORE UPDATE ON public.course_lessons FOR EACH ROW EXECUTE FUNCTION public.course_touch_updated_at();
CREATE TRIGGER trg_course_enrollments_touch BEFORE UPDATE ON public.course_enrollments FOR EACH ROW EXECUTE FUNCTION public.course_touch_updated_at();
CREATE TRIGGER trg_course_reviews_touch BEFORE UPDATE ON public.course_reviews FOR EACH ROW EXECUTE FUNCTION public.course_touch_updated_at();

-- keep aggregate rating in sync
CREATE OR REPLACE FUNCTION public.course_refresh_rating()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cid uuid := COALESCE(NEW.course_id, OLD.course_id);
BEGIN
  UPDATE public.courses c SET
    rating_avg = COALESCE((SELECT round(avg(rating)::numeric, 2) FROM public.course_reviews r WHERE r.course_id = cid), 0),
    rating_count = (SELECT count(*) FROM public.course_reviews r WHERE r.course_id = cid)
  WHERE c.id = cid;
  RETURN NULL;
END; $$;
CREATE TRIGGER trg_course_reviews_rating AFTER INSERT OR UPDATE OR DELETE ON public.course_reviews
FOR EACH ROW EXECUTE FUNCTION public.course_refresh_rating();

CREATE OR REPLACE FUNCTION public.course_refresh_enrollment_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cid uuid := COALESCE(NEW.course_id, OLD.course_id);
BEGIN
  UPDATE public.courses SET enrollment_count = (SELECT count(*) FROM public.course_enrollments e WHERE e.course_id = cid AND e.status <> 'revoked') WHERE id = cid;
  RETURN NULL;
END; $$;
CREATE TRIGGER trg_course_enrollment_count AFTER INSERT OR DELETE OR UPDATE ON public.course_enrollments
FOR EACH ROW EXECUTE FUNCTION public.course_refresh_enrollment_count();

-- ============ RLS ============
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_reviews ENABLE ROW LEVEL SECURITY;

-- courses
CREATE POLICY "Published courses are public" ON public.courses FOR SELECT TO anon, authenticated
USING (status = 'published' AND (school_id IS NULL OR EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_id AND s.status = 'approved' AND s.is_active IS NOT FALSE)));

CREATE POLICY "Owners and school managers read own courses" ON public.courses FOR SELECT TO authenticated
USING (owner_id = auth.uid() OR (school_id IS NOT NULL AND public.can_publish_for_school(school_id)) OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authorized creators insert courses" ON public.courses FOR INSERT TO authenticated
WITH CHECK (
  owner_id = auth.uid()
  AND public.can_upload_content(auth.uid())
  AND (school_id IS NULL OR public.can_publish_for_school(school_id))
);

CREATE POLICY "Owners and school managers update courses" ON public.courses FOR UPDATE TO authenticated
USING (owner_id = auth.uid() OR (school_id IS NOT NULL AND public.can_publish_for_school(school_id)) OR public.has_role(auth.uid(), 'admin'))
WITH CHECK (
  (owner_id = auth.uid() OR (school_id IS NOT NULL AND public.can_publish_for_school(school_id)) OR public.has_role(auth.uid(), 'admin'))
  AND (school_id IS NULL OR public.can_publish_for_school(school_id))
);

CREATE POLICY "Personal owners and school admins delete courses" ON public.courses FOR DELETE TO authenticated
USING (
  (school_id IS NULL AND owner_id = auth.uid())
  OR (school_id IS NOT NULL AND public.can_manage_school(school_id))
  OR public.has_role(auth.uid(), 'admin')
);

-- modules
CREATE POLICY "Modules of visible courses are readable" ON public.course_modules FOR SELECT TO anon, authenticated
USING (public.course_is_public(course_id));
CREATE POLICY "Managers read own course modules" ON public.course_modules FOR SELECT TO authenticated
USING (public.can_manage_course(course_id));
CREATE POLICY "Managers write course modules" ON public.course_modules FOR ALL TO authenticated
USING (public.can_manage_course(course_id)) WITH CHECK (public.can_manage_course(course_id));

-- lessons
CREATE POLICY "Preview lessons are public" ON public.course_lessons FOR SELECT TO anon, authenticated
USING (is_preview AND public.course_is_public(course_id));
CREATE POLICY "Entitled users read lessons" ON public.course_lessons FOR SELECT TO authenticated
USING (public.course_lesson_readable(course_id));
CREATE POLICY "Managers write lessons" ON public.course_lessons FOR ALL TO authenticated
USING (public.can_manage_course(course_id)) WITH CHECK (public.can_manage_course(course_id));

-- quizzes + questions
CREATE POLICY "Entitled users read quizzes" ON public.course_quizzes FOR SELECT TO authenticated
USING (public.course_lesson_readable(course_id));
CREATE POLICY "Managers write quizzes" ON public.course_quizzes FOR ALL TO authenticated
USING (public.can_manage_course(course_id)) WITH CHECK (public.can_manage_course(course_id));

CREATE POLICY "Entitled users read questions" ON public.course_questions FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.course_quizzes q WHERE q.id = quiz_id AND public.course_lesson_readable(q.course_id)));
CREATE POLICY "Managers write questions" ON public.course_questions FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.course_quizzes q WHERE q.id = quiz_id AND public.can_manage_course(q.course_id)))
WITH CHECK (EXISTS (SELECT 1 FROM public.course_quizzes q WHERE q.id = quiz_id AND public.can_manage_course(q.course_id)));

-- orders / payments
CREATE POLICY "Learners read own orders" ON public.course_orders FOR SELECT TO authenticated
USING (learner_id = auth.uid() OR public.can_manage_course(course_id));
CREATE POLICY "Learners create own orders" ON public.course_orders FOR INSERT TO authenticated
WITH CHECK (learner_id = auth.uid() AND public.course_is_public(course_id));
CREATE POLICY "Learners cancel own orders" ON public.course_orders FOR UPDATE TO authenticated
USING (learner_id = auth.uid() AND status = 'pending') WITH CHECK (learner_id = auth.uid() AND status IN ('pending','cancelled'));

CREATE POLICY "Learners read own payments" ON public.course_payments FOR SELECT TO authenticated
USING (learner_id = auth.uid() OR public.can_manage_course(course_id));

-- enrollments
CREATE POLICY "Learners read own enrollments" ON public.course_enrollments FOR SELECT TO authenticated
USING (learner_id = auth.uid() OR public.can_manage_course(course_id));
CREATE POLICY "Learners enroll in free courses" ON public.course_enrollments FOR INSERT TO authenticated
WITH CHECK (
  learner_id = auth.uid()
  AND public.course_is_public(course_id)
  AND EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.price = 0)
);
CREATE POLICY "Learners update own enrollment state" ON public.course_enrollments FOR UPDATE TO authenticated
USING (learner_id = auth.uid()) WITH CHECK (learner_id = auth.uid());
CREATE POLICY "Managers revoke enrollments" ON public.course_enrollments FOR DELETE TO authenticated
USING (public.can_manage_course(course_id));

-- progress
CREATE POLICY "Learners manage own progress" ON public.course_progress FOR ALL TO authenticated
USING (learner_id = auth.uid()) WITH CHECK (learner_id = auth.uid() AND public.is_enrolled_in_course(course_id));
CREATE POLICY "Managers read course progress" ON public.course_progress FOR SELECT TO authenticated
USING (public.can_manage_course(course_id));

-- submissions
CREATE POLICY "Learners manage own submissions" ON public.course_submissions FOR ALL TO authenticated
USING (learner_id = auth.uid()) WITH CHECK (learner_id = auth.uid() AND public.is_enrolled_in_course(course_id));
CREATE POLICY "Instructors read submissions" ON public.course_submissions FOR SELECT TO authenticated
USING (public.can_manage_course(course_id));
CREATE POLICY "Instructors grade submissions" ON public.course_submissions FOR UPDATE TO authenticated
USING (public.can_manage_course(course_id)) WITH CHECK (public.can_manage_course(course_id));

-- certificates
CREATE POLICY "Certificates are verifiable" ON public.course_certificates FOR SELECT TO anon, authenticated
USING (true);

-- reviews
CREATE POLICY "Reviews are public" ON public.course_reviews FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Enrolled learners write reviews" ON public.course_reviews FOR INSERT TO authenticated
WITH CHECK (learner_id = auth.uid() AND public.is_enrolled_in_course(course_id));
CREATE POLICY "Learners update own reviews" ON public.course_reviews FOR UPDATE TO authenticated
USING (learner_id = auth.uid()) WITH CHECK (learner_id = auth.uid());
CREATE POLICY "Learners delete own reviews" ON public.course_reviews FOR DELETE TO authenticated
USING (learner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- ============ DEMO CHECKOUT + LEARNING RPCs ============
CREATE OR REPLACE FUNCTION public.create_course_order(_course_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); c record; oid uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO c FROM public.courses WHERE id = _course_id;
  IF NOT FOUND OR NOT public.course_is_public(_course_id) THEN RAISE EXCEPTION 'Course not available'; END IF;
  INSERT INTO public.course_orders(course_id, learner_id, amount, currency)
  VALUES (_course_id, uid, c.price, c.currency) RETURNING id INTO oid;
  RETURN oid;
END; $$;

CREATE OR REPLACE FUNCTION public.confirm_demo_course_payment(_order_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); o record; eid uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO o FROM public.course_orders WHERE id = _order_id AND learner_id = uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF o.status = 'cancelled' THEN RAISE EXCEPTION 'Order cancelled'; END IF;
  IF NOT public.course_is_public(o.course_id) THEN RAISE EXCEPTION 'Course not available'; END IF;

  UPDATE public.course_orders SET status = 'paid', updated_at = now() WHERE id = _order_id;
  INSERT INTO public.course_payments(order_id, course_id, learner_id, amount, currency, provider, status, is_demo)
  VALUES (_order_id, o.course_id, uid, o.amount, o.currency, 'demo', 'succeeded', true);

  INSERT INTO public.course_enrollments(course_id, learner_id, order_id)
  VALUES (o.course_id, uid, _order_id)
  ON CONFLICT (course_id, learner_id) DO UPDATE SET status = 'active', order_id = EXCLUDED.order_id
  RETURNING id INTO eid;
  RETURN eid;
END; $$;

CREATE OR REPLACE FUNCTION public.set_course_lesson_progress(_lesson_id uuid, _watched_seconds integer, _completed boolean)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); cid uuid; total int; done int; pct int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT course_id INTO cid FROM public.course_lessons WHERE id = _lesson_id;
  IF cid IS NULL THEN RAISE EXCEPTION 'Lesson not found'; END IF;
  IF NOT public.is_enrolled_in_course(cid) THEN RAISE EXCEPTION 'Enrollment required'; END IF;

  INSERT INTO public.course_progress(course_id, lesson_id, learner_id, watched_seconds, completed, completed_at)
  VALUES (cid, _lesson_id, uid, GREATEST(_watched_seconds,0), _completed, CASE WHEN _completed THEN now() END)
  ON CONFLICT (lesson_id, learner_id) DO UPDATE
    SET watched_seconds = GREATEST(public.course_progress.watched_seconds, EXCLUDED.watched_seconds),
        completed = public.course_progress.completed OR EXCLUDED.completed,
        completed_at = COALESCE(public.course_progress.completed_at, EXCLUDED.completed_at),
        updated_at = now();

  SELECT count(*) INTO total FROM public.course_lessons WHERE course_id = cid AND is_required;
  SELECT count(*) INTO done FROM public.course_progress p
    JOIN public.course_lessons l ON l.id = p.lesson_id AND l.is_required
    WHERE p.course_id = cid AND p.learner_id = uid AND p.completed;
  pct := CASE WHEN COALESCE(total,0) = 0 THEN 0 ELSE LEAST(100, round(done::numeric * 100 / total)::int) END;

  UPDATE public.course_enrollments SET
    progress_percent = pct,
    last_lesson_id = _lesson_id,
    status = CASE WHEN pct >= (SELECT completion_threshold FROM public.courses WHERE id = cid) THEN 'completed' ELSE 'active' END,
    completed_at = CASE WHEN pct >= (SELECT completion_threshold FROM public.courses WHERE id = cid) THEN COALESCE(completed_at, now()) ELSE NULL END
  WHERE course_id = cid AND learner_id = uid;

  RETURN pct;
END; $$;

CREATE OR REPLACE FUNCTION public.issue_course_certificate(_course_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); e record; c record; code text; lname text; iname text; cname text; curname text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO e FROM public.course_enrollments WHERE course_id = _course_id AND learner_id = uid;
  IF NOT FOUND OR e.status <> 'completed' THEN RAISE EXCEPTION 'Course not completed'; END IF;
  SELECT * INTO c FROM public.courses WHERE id = _course_id;

  SELECT code INTO code FROM public.course_certificates WHERE course_id = _course_id AND learner_id = uid LIMIT 0;
  SELECT certificate_code INTO code FROM public.course_certificates WHERE course_id = _course_id AND learner_id = uid;
  IF code IS NOT NULL THEN RETURN code; END IF;

  SELECT trim(coalesce(first_name,'') || ' ' || coalesce(last_name,'')) INTO lname FROM public.profiles WHERE id = uid;
  SELECT trim(coalesce(first_name,'') || ' ' || coalesce(last_name,'')) INTO iname FROM public.profiles WHERE id = c.owner_id;
  SELECT name INTO cname FROM public.countries WHERE id = c.country_id;
  SELECT name INTO curname FROM public.curricula WHERE id = c.curriculum_id;

  code := 'SK-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  INSERT INTO public.course_certificates(course_id, learner_id, certificate_code, learner_name, course_title, instructor_name, country_name, curriculum_name)
  VALUES (_course_id, uid, code, NULLIF(lname,''), c.title, NULLIF(iname,''), cname, curname);
  RETURN code;
END; $$;

REVOKE EXECUTE ON FUNCTION public.create_course_order(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.confirm_demo_course_payment(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_course_lesson_progress(uuid, integer, boolean) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.issue_course_certificate(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_course_order(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_demo_course_payment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_course_lesson_progress(uuid, integer, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.issue_course_certificate(uuid) TO authenticated;
