-- ============================================================
-- Teacher class assignments: one entry per class with that class's streams and subjects.
-- Stored on the existing teacher rows; flat class_names/streams/subjects are derived from it
-- so every existing teacher-portal check keeps working.
-- ============================================================
ALTER TABLE public.school_teacher_employments ADD COLUMN IF NOT EXISTS class_assignments jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.school_teachers ADD COLUMN IF NOT EXISTS class_assignments jsonb NOT NULL DEFAULT '[]'::jsonb;

/** Validates and canonicalizes assignments: [{class_id, streams[], subject_ids[]}] -> adds class_name/subjects. */
CREATE OR REPLACE FUNCTION public.normalize_teacher_class_assignments(_school_id uuid, _assignments jsonb, _lenient boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_out jsonb := '[]'::jsonb;
  v_item jsonb;
  v_class public.school_classes;
  v_class_id uuid;
  v_seen uuid[] := '{}'::uuid[];
  v_class_streams text[];
  v_streams text[];
  v_stream text;
  v_canon text;
  v_sub_ids uuid[];
  v_names text[];
  v_sid uuid;
  v_sub_name text;
  v_sub_school uuid;
BEGIN
  IF _assignments IS NULL OR jsonb_typeof(_assignments) <> 'array' THEN
    RETURN '[]'::jsonb;
  END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(_assignments) LOOP
    v_class_id := nullif(v_item->>'class_id', '')::uuid;
    IF v_class_id IS NULL THEN
      IF _lenient THEN CONTINUE; END IF;
      RAISE EXCEPTION 'Each class assignment needs a class' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO v_class FROM public.school_classes WHERE id = v_class_id;
    IF NOT FOUND THEN
      IF _lenient THEN CONTINUE; END IF;
      RAISE EXCEPTION 'That class no longer exists' USING ERRCODE = '22023';
    END IF;
    IF v_class.school_id <> _school_id THEN
      RAISE EXCEPTION 'That class does not belong to this school' USING ERRCODE = '42501';
    END IF;
    IF v_class_id = ANY (v_seen) THEN
      IF _lenient THEN CONTINUE; END IF;
      RAISE EXCEPTION '% is assigned more than once. Edit the existing % assignment instead.', v_class.name, v_class.name
        USING ERRCODE = '23505';
    END IF;
    v_seen := v_seen || v_class_id;

    v_class_streams := ARRAY(
      SELECT DISTINCT ON (lower(trim(x))) trim(x)
        FROM unnest(coalesce(v_class.streams, '{}'::text[])) AS s, regexp_split_to_table(s, '\s*,\s*') AS x
       WHERE trim(x) <> '');
    v_streams := '{}'::text[];
    FOR v_stream IN SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(v_item->'streams') = 'array' THEN v_item->'streams' ELSE '[]'::jsonb END) LOOP
      v_stream := trim(coalesce(v_stream, ''));
      CONTINUE WHEN v_stream = '';
      v_canon := NULL;
      SELECT c INTO v_canon FROM unnest(v_class_streams) AS c WHERE lower(c) = lower(v_stream) LIMIT 1;
      IF v_canon IS NULL THEN
        IF _lenient THEN CONTINUE; END IF;
        RAISE EXCEPTION 'Stream "%" is not a stream of %', v_stream, v_class.name USING ERRCODE = '22023';
      END IF;
      IF NOT (v_canon = ANY (v_streams)) THEN v_streams := v_streams || v_canon; END IF;
    END LOOP;

    v_sub_ids := '{}'::uuid[];
    v_names := '{}'::text[];
    FOR v_sid IN
      SELECT DISTINCT nullif(x, '')::uuid
        FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(v_item->'subject_ids') = 'array' THEN v_item->'subject_ids' ELSE '[]'::jsonb END) AS x
    LOOP
      CONTINUE WHEN v_sid IS NULL;
      v_sub_name := NULL; v_sub_school := NULL;
      SELECT name, school_id INTO v_sub_name, v_sub_school FROM public.school_subjects WHERE id = v_sid;
      IF v_sub_school IS NULL THEN
        IF _lenient THEN CONTINUE; END IF;
        RAISE EXCEPTION 'That subject no longer exists' USING ERRCODE = '22023';
      END IF;
      IF v_sub_school <> _school_id THEN
        RAISE EXCEPTION 'Teacher subjects must belong to this school' USING ERRCODE = '42501';
      END IF;
      IF cardinality(coalesce(v_class.subject_ids, '{}'::uuid[])) > 0 AND NOT (v_sid = ANY (v_class.subject_ids)) THEN
        IF _lenient THEN CONTINUE; END IF;
        RAISE EXCEPTION '% is not a subject of %', v_sub_name, v_class.name USING ERRCODE = '22023';
      END IF;
      v_sub_ids := v_sub_ids || v_sid;
      v_names := v_names || v_sub_name;
    END LOOP;
    IF cardinality(v_sub_ids) = 0 AND cardinality(coalesce(v_class.subject_ids, '{}'::uuid[])) > 0 THEN
      IF _lenient THEN CONTINUE; END IF;
      RAISE EXCEPTION 'Choose at least one subject for %', v_class.name USING ERRCODE = '22023';
    END IF;

    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'class_id', v_class_id,
      'class_name', v_class.name,
      'streams', to_jsonb(v_streams),
      'subject_ids', to_jsonb(v_sub_ids),
      'subjects', to_jsonb(v_names)));
  END LOOP;
  RETURN v_out;
END;
$$;

/**
 * First clash between these assignments and another live teacher or pending invitation:
 * the same subject in the same class, on overlapping streams (no streams = the whole class).
 */
CREATE OR REPLACE FUNCTION public.teacher_assignment_conflict(
  _school_id uuid, _assignments jsonb, _employment_id uuid, _teacher_id uuid, _invitation_id uuid, _user_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH others AS (
    SELECT coalesce(nullif(trim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')), ''), p.email, 'another teacher') AS who,
           e.class_assignments AS a
      FROM public.school_teacher_employments e
      LEFT JOIN public.profiles p ON p.id = e.user_id
     WHERE e.school_id = _school_id
       AND e.status IN ('active', 'suspended', 'pending', 'pending_invite')
       AND e.id IS DISTINCT FROM _employment_id
       AND (_user_id IS NULL OR e.user_id IS DISTINCT FROM _user_id)
    UNION ALL
    SELECT coalesce(nullif(trim(t.full_name), ''), 'another teacher'), t.class_assignments
      FROM public.school_teachers t
     WHERE t.school_id = _school_id
       AND coalesce(t.status, 'active') = 'active'
       AND t.id IS DISTINCT FROM _teacher_id
       AND (_user_id IS NULL OR t.user_id IS DISTINCT FROM _user_id)
    UNION ALL
    SELECT coalesce(nullif(trim(coalesce(i.first_name, '') || ' ' || coalesce(i.last_name, '')), ''),
                    nullif(trim(coalesce(ip.first_name, '') || ' ' || coalesce(ip.last_name, '')), ''),
                    i.email, 'a teacher') || ' (invitation pending)',
           i.metadata->'class_assignments'
      FROM public.organization_invitations i
      LEFT JOIN public.profiles ip ON ip.id::text = nullif(i.metadata->>'target_user_id', '')
     WHERE i.org_type = 'school' AND i.org_id = _school_id AND i.role = 'teacher'
       AND i.status = 'pending' AND i.expires_at > now()
       AND i.id IS DISTINCT FROM _invitation_id
       AND (_user_id IS NULL OR nullif(i.metadata->>'target_user_id', '') IS DISTINCT FROM _user_id::text)
  ), other_items AS (
    SELECT o.who, x->>'class_id' AS cid,
           ARRAY(SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(x->'streams') = 'array' THEN x->'streams' ELSE '[]'::jsonb END)) AS streams,
           CASE WHEN jsonb_typeof(x->'subject_ids') = 'array' THEN x->'subject_ids' ELSE '[]'::jsonb END AS subs
      FROM others o, jsonb_array_elements(CASE WHEN jsonb_typeof(o.a) = 'array' THEN o.a ELSE '[]'::jsonb END) AS x
  ), mine AS (
    SELECT x->>'class_id' AS cid, coalesce(x->>'class_name', 'this class') AS cname,
           ARRAY(SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(x->'streams') = 'array' THEN x->'streams' ELSE '[]'::jsonb END)) AS streams,
           CASE WHEN jsonb_typeof(x->'subject_ids') = 'array' THEN x->'subject_ids' ELSE '[]'::jsonb END AS subs
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(_assignments) = 'array' THEN _assignments ELSE '[]'::jsonb END) AS x
  )
  SELECT format('%s in %s%s is already taught by %s. Choose another subject or stream.',
                ss.name, m.cname,
                CASE WHEN cardinality(m.streams) > 0 THEN ' (' || array_to_string(m.streams, ', ') || ')' ELSE '' END,
                oi.who)
    FROM mine m
    JOIN other_items oi ON oi.cid = m.cid
    CROSS JOIN LATERAL jsonb_array_elements_text(m.subs) AS ms(sid)
    JOIN public.school_subjects ss ON ss.id::text = ms.sid
   WHERE oi.subs ? ms.sid
     AND (cardinality(m.streams) = 0 OR cardinality(oi.streams) = 0
          OR EXISTS (SELECT 1 FROM unnest(m.streams) a, unnest(oi.streams) b WHERE lower(a) = lower(b)))
   LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.teacher_class_assignments_sync()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_inv public.organization_invitations;
  v_invite_flow boolean := false;
  v_adopt boolean := false;
  v_changed boolean;
  v_flat_changed boolean := false;
  v_conflict text;
  v_email text;
  v_is_emp boolean := TG_TABLE_NAME = 'school_teacher_employments';
BEGIN
  NEW.class_assignments := coalesce(NEW.class_assignments, '[]'::jsonb);
  IF jsonb_typeof(NEW.class_assignments) <> 'array' THEN
    RAISE EXCEPTION 'Class assignments must be a list' USING ERRCODE = '22023';
  END IF;

  -- Accepting an invitation: the employment adopts the classes the school chose in that invitation.
  -- Nested IFs: school_teachers rows have no invitation_id field.
  IF v_is_emp THEN
   IF NEW.invitation_id IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.invitation_id IS DISTINCT FROM OLD.invitation_id) THEN
    SELECT * INTO v_inv FROM public.organization_invitations WHERE id = NEW.invitation_id;
    IF FOUND AND v_inv.org_type = 'school' AND v_inv.org_id = NEW.school_id AND v_inv.role = 'teacher' AND v_inv.status = 'pending' THEN
      SELECT lower(email::text) INTO v_email FROM auth.users WHERE id = NEW.user_id;
      IF nullif(v_inv.metadata->>'target_user_id', '') = NEW.user_id::text
         OR (v_inv.email IS NOT NULL AND lower(v_inv.email) = v_email) THEN
        v_invite_flow := true;
        IF jsonb_typeof(v_inv.metadata->'class_assignments') = 'array' AND jsonb_array_length(v_inv.metadata->'class_assignments') > 0 THEN
          NEW.class_assignments := v_inv.metadata->'class_assignments';
          v_adopt := true;
        END IF;
      END IF;
    END IF;
   END IF;
  END IF;

  v_changed := (TG_OP = 'INSERT' AND jsonb_array_length(NEW.class_assignments) > 0)
            OR (TG_OP = 'UPDATE' AND NEW.class_assignments IS DISTINCT FROM OLD.class_assignments);
  IF TG_OP = 'UPDATE' THEN
    v_flat_changed := NEW.class_names IS DISTINCT FROM OLD.class_names OR NEW.subjects IS DISTINCT FROM OLD.subjects;
    IF v_is_emp THEN
      v_flat_changed := v_flat_changed OR NEW.streams IS DISTINCT FROM OLD.streams;
    END IF;
  END IF;

  -- Only the school's managers (or the invitation flow) decide who teaches what.
  IF (v_changed OR v_flat_changed) AND auth.uid() IS NOT NULL AND NOT v_invite_flow
     AND NOT (public.can_manage_school(NEW.school_id)
              OR public.is_school_owner(NEW.school_id, auth.uid())
              OR public.has_role(auth.uid(), 'admin'::app_role)) THEN
    RAISE EXCEPTION 'Only school administrators can change teaching assignments' USING ERRCODE = '42501';
  END IF;

  IF v_changed THEN
    NEW.class_assignments := public.normalize_teacher_class_assignments(NEW.school_id, NEW.class_assignments, v_adopt);
    IF NOT v_adopt THEN
      -- Separate branches: school_teachers rows have no invitation_id field.
      IF v_is_emp THEN
        v_conflict := public.teacher_assignment_conflict(
          NEW.school_id, NEW.class_assignments, NEW.id, NULL, NEW.invitation_id, NEW.user_id);
      ELSE
        v_conflict := public.teacher_assignment_conflict(
          NEW.school_id, NEW.class_assignments, NULL, NEW.id, NULL, NEW.user_id);
      END IF;
      IF v_conflict IS NOT NULL THEN
        RAISE EXCEPTION '%', v_conflict USING ERRCODE = '23505';
      END IF;
    END IF;
    NEW.class_names := ARRAY(SELECT x->>'class_name' FROM jsonb_array_elements(NEW.class_assignments) AS x);
    NEW.subjects := ARRAY(SELECT DISTINCT s FROM jsonb_array_elements(NEW.class_assignments) AS x, jsonb_array_elements_text(x->'subjects') AS s ORDER BY s);
    IF v_is_emp THEN
      NEW.streams := ARRAY(SELECT DISTINCT s FROM jsonb_array_elements(NEW.class_assignments) AS x, jsonb_array_elements_text(x->'streams') AS s ORDER BY s);
    ELSE
      NEW.class_ids := ARRAY(SELECT x->>'class_id' FROM jsonb_array_elements(NEW.class_assignments) AS x);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ste_class_assignments ON public.school_teacher_employments;
CREATE TRIGGER trg_ste_class_assignments
  BEFORE INSERT OR UPDATE ON public.school_teacher_employments
  FOR EACH ROW EXECUTE FUNCTION public.teacher_class_assignments_sync();

DROP TRIGGER IF EXISTS trg_school_teachers_class_assignments ON public.school_teachers;
CREATE TRIGGER trg_school_teachers_class_assignments
  BEFORE INSERT OR UPDATE ON public.school_teachers
  FOR EACH ROW EXECUTE FUNCTION public.teacher_class_assignments_sync();

-- ============================================================
-- Invitations carry the per-class assignments (checked for clashes when created).
-- ============================================================
DROP FUNCTION IF EXISTS public.invite_teacher_to_school(uuid, uuid, text, text, text, text, text, text, text[], text[], text[]);
CREATE FUNCTION public.invite_teacher_to_school(
  _school_id uuid, _user_id uuid DEFAULT NULL::uuid, _email text DEFAULT NULL::text, _phone text DEFAULT NULL::text,
  _first_name text DEFAULT NULL::text, _last_name text DEFAULT NULL::text, _role_title text DEFAULT NULL::text,
  _department text DEFAULT NULL::text, _subjects text[] DEFAULT NULL::text[], _class_names text[] DEFAULT NULL::text[],
  _streams text[] DEFAULT NULL::text[], _class_assignments jsonb DEFAULT NULL::jsonb)
RETURNS TABLE(invitation_id uuid, token text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_email text := nullif(lower(trim(_email)), '');
  v_id uuid;
  v_token text;
  v_account_type text;
  v_existing uuid;
  v_assign jsonb;
  v_conflict text;
  v_subjects text[] := coalesce(_subjects, '{}'::text[]);
  v_classes text[] := coalesce(_class_names, '{}'::text[]);
  v_streams text[] := coalesce(_streams, '{}'::text[]);
BEGIN
  IF NOT (public.can_manage_school(_school_id) OR public.has_role(auth.uid(), 'admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized to invite teachers for this school';
  END IF;

  IF _user_id IS NOT NULL THEN
    SELECT account_type INTO v_account_type FROM public.profiles WHERE id = _user_id;
    IF v_account_type = 'learner' THEN
      RAISE EXCEPTION 'This account is registered as a learner and cannot be invited as a teacher';
    END IF;
    IF public.is_school_owner(_school_id, _user_id) THEN
      RAISE EXCEPTION 'The school owner cannot be invited as a teacher of their own school';
    END IF;
    IF v_email IS NULL THEN
      SELECT lower(p.email) INTO v_email FROM public.profiles p WHERE p.id = _user_id;
    END IF;
  END IF;

  IF _user_id IS NULL AND v_email IS NULL THEN
    RAISE EXCEPTION 'An email address is required to invite a teacher without an account';
  END IF;

  IF _user_id IS NULL AND v_email IS NOT NULL THEN
    SELECT u.id INTO v_existing FROM auth.users u WHERE lower(u.email) = v_email LIMIT 1;
    IF v_existing IS NULL THEN
      SELECT p.id INTO v_existing FROM public.profiles p WHERE lower(p.email) = v_email LIMIT 1;
    END IF;
    IF v_existing IS NOT NULL THEN
      RAISE EXCEPTION 'An account already exists with this email. Search for the user and invite the existing account instead.';
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.school_teacher_employments e
    LEFT JOIN public.profiles p ON p.id = e.user_id
    WHERE e.school_id = _school_id
      AND e.status IN ('pending_invite','pending','active','suspended')
      AND ((_user_id IS NOT NULL AND e.user_id = _user_id)
        OR (v_email IS NOT NULL AND lower(p.email) = v_email))
  ) THEN
    RAISE EXCEPTION 'This person already has a live relationship with the school';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.organization_invitations i
    WHERE i.org_type = 'school' AND i.org_id = _school_id
      AND i.status = 'pending' AND i.expires_at > now()
      AND ((v_email IS NOT NULL AND lower(i.email) = v_email)
        OR (_user_id IS NOT NULL AND nullif(i.metadata->>'target_user_id','')::uuid = _user_id))
  ) THEN
    RAISE EXCEPTION 'A pending invitation already exists for this email at this school';
  END IF;

  v_assign := public.normalize_teacher_class_assignments(_school_id, coalesce(_class_assignments, '[]'::jsonb), false);
  IF jsonb_array_length(v_assign) > 0 THEN
    v_conflict := public.teacher_assignment_conflict(_school_id, v_assign, NULL, NULL, NULL, _user_id);
    IF v_conflict IS NOT NULL THEN
      RAISE EXCEPTION '%', v_conflict USING ERRCODE = '23505';
    END IF;
    v_classes := ARRAY(SELECT x->>'class_name' FROM jsonb_array_elements(v_assign) AS x);
    v_subjects := ARRAY(SELECT DISTINCT s FROM jsonb_array_elements(v_assign) AS x, jsonb_array_elements_text(x->'subjects') AS s ORDER BY s);
    v_streams := ARRAY(SELECT DISTINCT s FROM jsonb_array_elements(v_assign) AS x, jsonb_array_elements_text(x->'streams') AS s ORDER BY s);
  END IF;

  INSERT INTO public.organization_invitations (
    org_type, org_id, role, invited_by, email, phone, first_name, last_name, metadata
  ) VALUES (
    'school', _school_id, 'teacher', auth.uid(), v_email, nullif(trim(_phone),''),
    _first_name, _last_name,
    jsonb_build_object(
      'target_user_id', _user_id,
      'role_title', _role_title,
      'department', _department,
      'subjects', to_jsonb(v_subjects),
      'class_names', to_jsonb(v_classes),
      'streams', to_jsonb(v_streams),
      'class_assignments', v_assign
    )
  )
  RETURNING id, organization_invitations.token INTO v_id, v_token;

  IF _user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
    SELECT _user_id, 'school_invitation', v_id, 'organization_invitation',
           s.name || ' invited you to join as a teacher'
    FROM public.schools s WHERE s.id = _school_id;
  END IF;

  RETURN QUERY SELECT v_id, v_token;
END;
$function$;

-- ============================================================
-- One class per class teacher within a school.
-- ============================================================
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
          OR NEW.school_id IS DISTINCT FROM OLD.school_id) THEN
    IF NOT public.is_school_teacher_any(NEW.class_teacher_id, NEW.school_id) THEN
      RAISE EXCEPTION 'The class teacher must be an active teacher at this school' USING ERRCODE = '42501';
    END IF;
    v_existing := NULL;
    SELECT c.name INTO v_existing FROM public.school_classes c
     WHERE c.school_id = NEW.school_id AND c.id <> NEW.id AND c.class_teacher_id = NEW.class_teacher_id
     LIMIT 1;
    IF v_existing IS NOT NULL THEN
      RAISE EXCEPTION 'This teacher is already the class teacher of %. A teacher can be class teacher of one class only.', v_existing
        USING ERRCODE = '23505';
    END IF;
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.subject_ids IS DISTINCT FROM OLD.subject_ids) AND EXISTS (
       SELECT 1 FROM unnest(coalesce(NEW.subject_ids, '{}'::uuid[])) AS sid
        WHERE NOT EXISTS (SELECT 1 FROM public.school_subjects s WHERE s.id = sid AND s.school_id = NEW.school_id)) THEN
    RAISE EXCEPTION 'Class subjects must belong to this school' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_school_classes_class_teacher
  ON public.school_classes (school_id, class_teacher_id) WHERE class_teacher_id IS NOT NULL;

-- ============================================================
-- Learners only take subjects of their class.
-- ============================================================
CREATE OR REPLACE FUNCTION public.school_learners_assignment_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_class public.school_classes;
  v_class_changed boolean := TG_OP = 'INSERT' OR NEW.class_id IS DISTINCT FROM OLD.class_id;
  v_stream_changed boolean := TG_OP = 'INSERT' OR NEW.stream IS DISTINCT FROM OLD.stream;
  v_explicit boolean := coalesce(current_setting('soma.learner_assignment', true), '') = 'on';
  v_class_subjects uuid[];
  v_class_label text;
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
      NEW.stream := NULL;
    ELSIF NEW.stream IS NOT NULL AND cardinality(coalesce(v_class.streams, '{}'::text[])) = 0 AND v_class_changed AND TG_OP = 'UPDATE' THEN
      NEW.stream := NULL;
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' AND v_class_changed AND NOT v_explicit AND NEW.subject_ids = OLD.subject_ids THEN
    NEW.subject_ids := '{}'::uuid[];
  END IF;

  IF cardinality(NEW.subject_ids) > 0 AND (TG_OP = 'INSERT' OR NEW.subject_ids IS DISTINCT FROM OLD.subject_ids) THEN
    NEW.subject_ids := ARRAY(SELECT DISTINCT x FROM unnest(NEW.subject_ids) AS x ORDER BY x);
    IF EXISTS (SELECT 1 FROM unnest(NEW.subject_ids) AS sid
                WHERE NOT EXISTS (SELECT 1 FROM public.school_subjects s WHERE s.id = sid AND s.school_id = NEW.school_id)) THEN
      RAISE EXCEPTION 'Learner subjects must belong to this school' USING ERRCODE = '42501';
    END IF;
    IF NEW.class_id IS NOT NULL THEN
      SELECT c.subject_ids, c.name INTO v_class_subjects, v_class_label FROM public.school_classes c WHERE c.id = NEW.class_id;
      IF cardinality(coalesce(v_class_subjects, '{}'::uuid[])) > 0 AND NOT (NEW.subject_ids <@ v_class_subjects) THEN
        RAISE EXCEPTION 'Learners can only take subjects of their class (%)', v_class_label USING ERRCODE = '22023';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ============================================================
-- Teacher learner visibility follows each class assignment's streams and subjects.
-- ============================================================
CREATE OR REPLACE FUNCTION public.teacher_class_scopes(_user_id uuid, _school_id uuid)
RETURNS TABLE(class_key text, streams text[], subjects text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.normalize_class_label(coalesce(c.name, x->>'class_name')),
         ARRAY(SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(x->'streams') = 'array' THEN x->'streams' ELSE '[]'::jsonb END)),
         coalesce(
           (SELECT array_agg(ss.name) FROM public.school_subjects ss
             WHERE ss.school_id = _school_id
               AND ss.id::text IN (SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(x->'subject_ids') = 'array' THEN x->'subject_ids' ELSE '[]'::jsonb END))),
           ARRAY(SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(x->'subjects') = 'array' THEN x->'subjects' ELSE '[]'::jsonb END)))
    FROM (
      SELECT e.class_assignments AS a FROM public.school_teacher_employments e
       WHERE e.user_id = _user_id AND e.school_id = _school_id AND e.status = 'active'
      UNION ALL
      SELECT t.class_assignments FROM public.school_teachers t
       WHERE t.user_id = _user_id AND t.school_id = _school_id AND coalesce(t.status, 'active') = 'active'
    ) r
    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.a) = 'array' THEN r.a ELSE '[]'::jsonb END) AS x
    LEFT JOIN public.school_classes c ON c.id::text = x->>'class_id' AND c.school_id = _school_id
  UNION ALL
  -- Older assignments without per-class detail: every listed class, all streams, the teacher's subjects.
  SELECT public.normalize_class_label(cn), '{}'::text[], coalesce(e.subjects, '{}'::text[])
    FROM public.school_teacher_employments e, unnest(e.class_names) AS cn
   WHERE e.user_id = _user_id AND e.school_id = _school_id AND e.status = 'active'
     AND jsonb_array_length(coalesce(e.class_assignments, '[]'::jsonb)) = 0
  UNION ALL
  SELECT public.normalize_class_label(cn), '{}'::text[], coalesce(t.subjects, '{}'::text[])
    FROM public.school_teachers t, unnest(t.class_names) AS cn
   WHERE t.user_id = _user_id AND t.school_id = _school_id AND coalesce(t.status, 'active') = 'active'
     AND jsonb_array_length(coalesce(t.class_assignments, '[]'::jsonb)) = 0
  UNION ALL
  SELECT public.normalize_class_label(c.name), '{}'::text[], coalesce(t.subjects, '{}'::text[])
    FROM public.school_teachers t
    JOIN public.school_classes c ON c.school_id = t.school_id AND c.id::text = ANY (t.class_ids::text[])
   WHERE t.user_id = _user_id AND t.school_id = _school_id AND coalesce(t.status, 'active') = 'active'
     AND jsonb_array_length(coalesce(t.class_assignments, '[]'::jsonb)) = 0;
$$;

CREATE OR REPLACE FUNCTION public.get_teacher_learners(_school_id uuid)
RETURNS TABLE(id uuid, full_name text, learner_uid text, class_id uuid, class_name text, stream text, level text, gender text,
              status text, auth_user_id uuid, user_id uuid, created_at timestamp with time zone, avatar_url text,
              learning_mode text, mode_started_at timestamp with time zone, subject_ids uuid[], subject_names text[], is_class_teacher boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
#variable_conflict use_column
DECLARE
  _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL OR NOT public.is_school_teacher_any(_uid, _school_id) THEN
    RETURN;
  END IF;

  RETURN QUERY
    WITH scopes AS (
      SELECT s.class_key AS k, s.streams AS sc_streams, s.subjects AS sc_subjects,
             EXISTS (SELECT 1 FROM public.school_subjects ss, unnest(s.subjects) AS t
                      WHERE ss.school_id = _school_id AND public.subject_labels_match(ss.name, t)) AS resolvable
        FROM public.teacher_class_scopes(_uid, _school_id) s
       WHERE coalesce(s.class_key, '') <> ''
    ), base AS (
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
                   AND public.normalize_class_label(c2.name) = public.normalize_class_label(b.class_name)))) AS mine
        FROM base b
    )
    SELECT n.id, n.full_name, n.learner_uid, n.class_id, coalesce(n.class_name, n.c_name), n.stream, n.level, n.gender,
           n.status, n.auth_user_id, n.user_id, n.created_at, p.avatar_url, n.learning_mode, n.mode_started_at,
           n.eff_subjects, n.eff_names, coalesce(n.mine, false)
      FROM named n
      LEFT JOIN public.profiles p ON p.id = coalesce(n.auth_user_id, n.user_id)
     WHERE coalesce(n.mine, false)
        OR EXISTS (
             SELECT 1 FROM scopes sc
              WHERE sc.k IN (public.normalize_class_label(n.class_name), public.normalize_class_label(n.c_name))
                AND (cardinality(sc.sc_streams) = 0 OR n.stream IS NULL OR public.school_stream_matches(sc.sc_streams, n.stream))
                AND (cardinality(sc.sc_subjects) = 0
                     OR NOT sc.resolvable
                     OR cardinality(n.eff_names) = 0
                     OR EXISTS (SELECT 1 FROM unnest(n.eff_names) AS ln, unnest(sc.sc_subjects) AS ts
                                 WHERE public.subject_labels_match(ln, ts))))
     ORDER BY n.full_name;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.normalize_teacher_class_assignments(uuid, jsonb, boolean) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.teacher_assignment_conflict(uuid, jsonb, uuid, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.teacher_class_assignments_sync() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.teacher_class_scopes(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.invite_teacher_to_school(uuid, uuid, text, text, text, text, text, text, text[], text[], text[], jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.invite_teacher_to_school(uuid, uuid, text, text, text, text, text, text, text[], text[], text[], jsonb) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.get_teacher_learners(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_teacher_learners(uuid) TO authenticated;