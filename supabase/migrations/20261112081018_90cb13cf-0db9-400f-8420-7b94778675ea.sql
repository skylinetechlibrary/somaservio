-- ============================================================
-- School classes: no duplicates per school + class teacher
-- ============================================================
ALTER TABLE public.school_classes ADD COLUMN IF NOT EXISTS class_teacher_id uuid;

CREATE OR REPLACE FUNCTION public.school_classes_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_existing text;
BEGIN
  NEW.name := trim(coalesce(NEW.name, ''));
  IF public.normalize_class_label(NEW.name) = '' THEN
    RAISE EXCEPTION 'A class name is required';
  END IF;
  IF TG_OP = 'INSERT' OR NEW.name IS DISTINCT FROM OLD.name OR NEW.school_id IS DISTINCT FROM OLD.school_id THEN
    SELECT c.name INTO v_existing
      FROM public.school_classes c
     WHERE c.school_id = NEW.school_id AND c.id <> NEW.id
       AND public.normalize_class_label(c.name) = public.normalize_class_label(NEW.name)
     LIMIT 1;
    IF v_existing IS NOT NULL THEN
      RAISE EXCEPTION '% already exists in this school. Edit the existing class to change its streams or subjects.', v_existing
        USING ERRCODE = '23505';
    END IF;
  END IF;
  IF NEW.class_teacher_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.class_teacher_id IS DISTINCT FROM OLD.class_teacher_id
          OR NEW.school_id IS DISTINCT FROM OLD.school_id)
     AND NOT public.is_school_teacher_any(NEW.class_teacher_id, NEW.school_id) THEN
    RAISE EXCEPTION 'The class teacher must be an active teacher at this school' USING ERRCODE = '42501';
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.subject_ids IS DISTINCT FROM OLD.subject_ids) AND EXISTS (
       SELECT 1 FROM unnest(coalesce(NEW.subject_ids, '{}'::uuid[])) AS sid
        WHERE NOT EXISTS (SELECT 1 FROM public.school_subjects s WHERE s.id = sid AND s.school_id = NEW.school_id)) THEN
    RAISE EXCEPTION 'Class subjects must belong to this school' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_school_classes_guard ON public.school_classes;
CREATE TRIGGER trg_school_classes_guard
  BEFORE INSERT OR UPDATE ON public.school_classes
  FOR EACH ROW EXECUTE FUNCTION public.school_classes_guard();

-- Race-safe guarantee: one class per (school, normalized class name). Other schools are unaffected.
CREATE UNIQUE INDEX IF NOT EXISTS uq_school_classes_school_class
  ON public.school_classes (school_id, public.normalize_class_label(name));

-- ============================================================
-- Learner subject assignments on the existing enrollment row.
-- Empty = follows the class's subjects; otherwise an explicit list.
-- ============================================================
ALTER TABLE public.school_learners ADD COLUMN IF NOT EXISTS subject_ids uuid[] NOT NULL DEFAULT '{}'::uuid[];

CREATE OR REPLACE FUNCTION public.school_stream_matches(_streams text[], _stream text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT EXISTS (
    SELECT 1 FROM unnest(coalesce(_streams, '{}'::text[])) AS s, regexp_split_to_table(s, '\s*,\s*') AS x
     WHERE lower(trim(x)) <> '' AND lower(trim(x)) = lower(trim(coalesce(_stream, '')))
  );
$$;

CREATE OR REPLACE FUNCTION public.school_learners_assignment_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_class public.school_classes;
  v_class_changed boolean := TG_OP = 'INSERT' OR NEW.class_id IS DISTINCT FROM OLD.class_id;
  v_stream_changed boolean := TG_OP = 'INSERT' OR NEW.stream IS DISTINCT FROM OLD.stream;
  v_explicit boolean := coalesce(current_setting('soma.learner_assignment', true), '') = 'on';
BEGIN
  NEW.subject_ids := coalesce(NEW.subject_ids, '{}'::uuid[]);
  NEW.stream := nullif(trim(coalesce(NEW.stream, '')), '');

  IF NEW.class_id IS NOT NULL AND (v_class_changed OR v_stream_changed OR NEW.school_id IS DISTINCT FROM OLD.school_id) THEN
    SELECT * INTO v_class FROM public.school_classes WHERE id = NEW.class_id;
    IF NOT FOUND OR v_class.school_id <> NEW.school_id THEN
      RAISE EXCEPTION 'That class does not belong to this school' USING ERRCODE = '42501';
    END IF;
    NEW.class_name := v_class.name;
    IF NEW.stream IS NOT NULL AND cardinality(coalesce(v_class.streams, '{}'::text[])) > 0
       AND NOT public.school_stream_matches(v_class.streams, NEW.stream) THEN
      IF v_stream_changed AND (TG_OP = 'INSERT' OR v_explicit OR NOT v_class_changed) THEN
        RAISE EXCEPTION 'Stream "%" is not a stream of %', NEW.stream, v_class.name USING ERRCODE = '22023';
      END IF;
      NEW.stream := NULL; -- moved class: the old stream does not exist there
    ELSIF NEW.stream IS NOT NULL AND cardinality(coalesce(v_class.streams, '{}'::text[])) = 0 AND v_class_changed AND TG_OP = 'UPDATE' THEN
      NEW.stream := NULL;
    END IF;
  END IF;

  -- A class move without an explicit subject choice follows the new class's subjects.
  IF TG_OP = 'UPDATE' AND v_class_changed AND NOT v_explicit AND NEW.subject_ids = OLD.subject_ids THEN
    NEW.subject_ids := '{}'::uuid[];
  END IF;

  IF cardinality(NEW.subject_ids) > 0 AND (TG_OP = 'INSERT' OR NEW.subject_ids IS DISTINCT FROM OLD.subject_ids) THEN
    NEW.subject_ids := ARRAY(SELECT DISTINCT x FROM unnest(NEW.subject_ids) AS x ORDER BY x);
    IF EXISTS (SELECT 1 FROM unnest(NEW.subject_ids) AS sid
                WHERE NOT EXISTS (SELECT 1 FROM public.school_subjects s WHERE s.id = sid AND s.school_id = NEW.school_id)) THEN
      RAISE EXCEPTION 'Learner subjects must belong to this school' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_school_learner_assignment_guard ON public.school_learners;
CREATE TRIGGER trg_school_learner_assignment_guard
  BEFORE INSERT OR UPDATE ON public.school_learners
  FOR EACH ROW EXECUTE FUNCTION public.school_learners_assignment_guard();

/** The class teacher of a learner's class (by class id, else by class name within the school). */
CREATE OR REPLACE FUNCTION public.class_teacher_for(_school_id uuid, _class_id uuid, _class_name text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT c.class_teacher_id FROM public.school_classes c
   WHERE c.school_id = _school_id
     AND (c.id = _class_id OR (_class_id IS NULL AND _class_name IS NOT NULL
          AND public.normalize_class_label(c.name) = public.normalize_class_label(_class_name)))
   ORDER BY (c.id = _class_id) DESC NULLS LAST
   LIMIT 1;
$$;
REVOKE EXECUTE ON FUNCTION public.class_teacher_for(uuid, uuid, text) FROM PUBLIC, anon, authenticated;

-- History + notifications for class moves and subject changes (every path: edit, enrollment-type change, direct owner edit).
CREATE OR REPLACE FUNCTION public.school_learners_assignment_notify()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_learner uuid := coalesce(NEW.auth_user_id, NEW.user_id);
  v_school text;
  v_old_teacher uuid;
  v_new_teacher uuid;
  v_from text := coalesce(nullif(OLD.class_name, ''), 'no class');
  v_to text := coalesce(nullif(NEW.class_name, ''), 'no class');
BEGIN
  IF NEW.status NOT IN ('active', 'suspended') THEN RETURN NEW; END IF;

  IF NEW.class_id IS DISTINCT FROM OLD.class_id
     OR public.normalize_class_label(OLD.class_name) IS DISTINCT FROM public.normalize_class_label(NEW.class_name) THEN
    SELECT name INTO v_school FROM public.schools WHERE id = NEW.school_id;
    v_old_teacher := public.class_teacher_for(OLD.school_id, OLD.class_id, OLD.class_name);
    v_new_teacher := public.class_teacher_for(NEW.school_id, NEW.class_id, NEW.class_name);

    IF v_learner IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
      VALUES (v_learner, 'school_class_changed', NEW.school_id, 'school',
              coalesce(v_school, 'Your school') || ' moved you from ' || v_from || ' to ' || v_to
              || coalesce(' (' || NEW.stream || ')', '') || '. Your class work and subjects now follow ' || v_to || '.');
    END IF;
    IF v_old_teacher IS NOT NULL AND v_old_teacher IS DISTINCT FROM v_new_teacher THEN
      INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
      VALUES (v_old_teacher, 'school_class_changed', NEW.school_id, 'school',
              NEW.full_name || ' has moved from your class ' || v_from || ' to ' || v_to || '.');
    END IF;
    IF v_new_teacher IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
      VALUES (v_new_teacher, 'school_class_changed', NEW.school_id, 'school',
              CASE WHEN v_new_teacher IS NOT DISTINCT FROM v_old_teacher
                   THEN NEW.full_name || ' has moved from ' || v_from || ' to ' || v_to || ', which you also teach as class teacher.'
                   ELSE NEW.full_name || ' has joined your class ' || v_to || coalesce(' (' || NEW.stream || ')', '')
                        || ', moving from ' || v_from || '.' END);
    END IF;
  ELSIF NEW.subject_ids IS DISTINCT FROM OLD.subject_ids THEN
    INSERT INTO public.school_learner_enrollment_events
      (enrollment_id, school_id, learner_user_id, event_type, from_mode, to_mode, from_status, to_status,
       class_id, class_name, stream, effective_at, actor_id, note)
    VALUES (NEW.id, NEW.school_id, v_learner, 'subjects_changed', OLD.learning_mode, NEW.learning_mode, OLD.status, NEW.status,
            NEW.class_id, NEW.class_name, NEW.stream, now(), auth.uid(),
            CASE WHEN cardinality(NEW.subject_ids) = 0 THEN 'Follows the class subjects'
                 ELSE (SELECT string_agg(s.name, ', ' ORDER BY s.name) FROM public.school_subjects s WHERE s.id = ANY (NEW.subject_ids)) END);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_school_learner_assignment_notify ON public.school_learners;
CREATE TRIGGER trg_school_learner_assignment_notify
  AFTER UPDATE OF class_id, class_name, subject_ids ON public.school_learners
  FOR EACH ROW EXECUTE FUNCTION public.school_learners_assignment_notify();

-- ============================================================
-- One authorized action to edit a learner's class, stream and subjects
-- ============================================================
CREATE OR REPLACE FUNCTION public.update_learner_assignment(
  _enrollment_id uuid, _class_id uuid, _stream text DEFAULT NULL, _subject_ids uuid[] DEFAULT NULL)
RETURNS TABLE(class_id uuid, class_name text, stream text, subject_ids uuid[])
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
#variable_conflict use_column
DECLARE
  r public.school_learners;
  v_class public.school_classes;
  v_subjects uuid[];
BEGIN
  SELECT * INTO r FROM public.school_learners l WHERE l.id = _enrollment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Enrollment not found' USING ERRCODE = 'P0002'; END IF;
  IF NOT (public.can_manage_school(r.school_id) OR EXISTS (
            SELECT 1 FROM public.schools s WHERE s.id = r.school_id AND s.owner_id = auth.uid()
               AND s.status = 'approved' AND coalesce(s.is_active, false))) THEN
    RAISE EXCEPTION 'Not authorized to edit learners of this school' USING ERRCODE = '42501';
  END IF;
  IF r.status NOT IN ('active', 'suspended') THEN
    RAISE EXCEPTION 'Only current learners can be reassigned; earlier enrollments stay as history.' USING ERRCODE = 'P0001';
  END IF;
  IF _class_id IS NULL THEN RAISE EXCEPTION 'Choose a class for this learner' USING ERRCODE = '22023'; END IF;
  SELECT * INTO v_class FROM public.school_classes c WHERE c.id = _class_id AND c.school_id = r.school_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'That class does not belong to this school' USING ERRCODE = '42501'; END IF;

  v_subjects := ARRAY(SELECT DISTINCT x FROM unnest(coalesce(_subject_ids, '{}'::uuid[])) AS x WHERE x IS NOT NULL ORDER BY x);
  -- Same as the class list -> keep following the class (future class subject edits apply automatically).
  IF _subject_ids IS NULL OR v_subjects = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_class.subject_ids, '{}'::uuid[])) AS x ORDER BY x) THEN
    v_subjects := '{}'::uuid[];
  END IF;

  PERFORM set_config('soma.learner_assignment', 'on', true);
  UPDATE public.school_learners l
     SET class_id = v_class.id,
         class_name = v_class.name,
         stream = nullif(trim(coalesce(_stream, '')), ''),
         subject_ids = v_subjects,
         updated_at = now()
   WHERE l.id = _enrollment_id;
  PERFORM set_config('soma.learner_assignment', '', true);

  RETURN QUERY SELECT l.class_id, l.class_name, l.stream, l.subject_ids FROM public.school_learners l WHERE l.id = _enrollment_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.update_learner_assignment(uuid, uuid, text, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_learner_assignment(uuid, uuid, text, uuid[]) TO authenticated;

-- ============================================================
-- Teacher learner visibility: class teacher -> whole class;
-- subject teacher -> assigned classes, learners taking their subjects.
-- No whole-school fallback.
-- ============================================================
CREATE OR REPLACE FUNCTION public.subject_label_key(_label text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT regexp_replace(lower(coalesce(_label, '')), '[^a-z0-9]', '', 'g');
$$;

/** "Math" ~ "Mathematics", "eng" ~ "English", "ENGLISH" ~ "English". */
CREATE OR REPLACE FUNCTION public.subject_labels_match(_a text, _b text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT x <> '' AND y <> '' AND (
           x = y
        OR (length(x) >= 3 AND left(y, length(x)) = x)
        OR (length(y) >= 3 AND left(x, length(y)) = y))
    FROM (SELECT public.subject_label_key(_a) AS x, public.subject_label_key(_b) AS y) k;
$$;

DROP FUNCTION IF EXISTS public.get_teacher_learners(uuid);
CREATE FUNCTION public.get_teacher_learners(_school_id uuid)
RETURNS TABLE(id uuid, full_name text, learner_uid text, class_id uuid, class_name text, stream text, level text,
              gender text, status text, auth_user_id uuid, user_id uuid, created_at timestamptz, avatar_url text,
              learning_mode text, mode_started_at timestamptz, subject_ids uuid[], subject_names text[],
              is_class_teacher boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
#variable_conflict use_column
DECLARE
  _uid uuid := auth.uid();
  _keys text[];
  _subjects text[];
  _resolvable boolean;
BEGIN
  IF _uid IS NULL OR NOT public.is_school_teacher_any(_uid, _school_id) THEN
    RETURN;
  END IF;
  _keys := public.teacher_assigned_class_keys(_uid, _school_id);
  SELECT coalesce(array_agg(DISTINCT x) FILTER (WHERE public.subject_label_key(x) <> ''), '{}'::text[]) INTO _subjects FROM (
    SELECT unnest(e.subjects) AS x FROM public.school_teacher_employments e
     WHERE e.user_id = _uid AND e.school_id = _school_id AND e.status = 'active'
    UNION ALL
    SELECT unnest(t.subjects) FROM public.school_teachers t
     WHERE t.user_id = _uid AND t.school_id = _school_id AND coalesce(t.status, 'active') = 'active'
  ) s;
  -- Subject labels that match none of the school's subjects can't narrow a class list.
  _resolvable := EXISTS (SELECT 1 FROM public.school_subjects ss, unnest(_subjects) AS t
                          WHERE ss.school_id = _school_id AND public.subject_labels_match(ss.name, t));

  RETURN QUERY
    WITH base AS (
      SELECT l.*, c.name AS c_name, c.class_teacher_id,
             CASE WHEN cardinality(l.subject_ids) > 0 THEN l.subject_ids ELSE coalesce(c.subject_ids, '{}'::uuid[]) END AS eff_subjects
        FROM public.school_learners l
        LEFT JOIN public.school_classes c ON c.id = l.class_id AND c.school_id = l.school_id
       WHERE l.school_id = _school_id AND l.status = 'active'
    ), named AS (
      SELECT b.*,
             coalesce((SELECT array_agg(ss.name ORDER BY ss.display_order, ss.name) FROM public.school_subjects ss
                        WHERE ss.school_id = _school_id AND ss.id = ANY (b.eff_subjects)), '{}'::text[]) AS eff_names,
             (b.class_teacher_id = _uid OR (b.class_id IS NULL AND EXISTS (
                SELECT 1 FROM public.school_classes c2 WHERE c2.school_id = _school_id AND c2.class_teacher_id = _uid
                   AND public.normalize_class_label(c2.name) = public.normalize_class_label(b.class_name)))) AS mine,
             (public.normalize_class_label(b.class_name) = ANY (_keys) OR public.normalize_class_label(b.c_name) = ANY (_keys)) AS in_class
        FROM base b
    )
    SELECT n.id, n.full_name, n.learner_uid, n.class_id, coalesce(n.class_name, n.c_name), n.stream, n.level, n.gender,
           n.status, n.auth_user_id, n.user_id, n.created_at, p.avatar_url, n.learning_mode, n.mode_started_at,
           n.eff_subjects, n.eff_names, coalesce(n.mine, false)
      FROM named n
      LEFT JOIN public.profiles p ON p.id = coalesce(n.auth_user_id, n.user_id)
     WHERE coalesce(n.mine, false)
        OR (n.in_class AND (
              cardinality(_subjects) = 0
           OR NOT _resolvable
           OR cardinality(n.eff_names) = 0
           OR EXISTS (SELECT 1 FROM unnest(n.eff_names) AS ln, unnest(_subjects) AS ts WHERE public.subject_labels_match(ln, ts))))
     ORDER BY n.full_name;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_teacher_learners(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_teacher_learners(uuid) TO authenticated;

-- Live updates for school admins (their school's rows) and learners (their own row); RLS still applies.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime'
                      AND schemaname = 'public' AND tablename = 'school_learners') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.school_learners;
  END IF;
END $$;