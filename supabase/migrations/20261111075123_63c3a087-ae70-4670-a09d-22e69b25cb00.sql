-- Learner enrollment types (physical / online), transitions & history
ALTER TABLE public.school_learners
  ADD COLUMN IF NOT EXISTS learning_mode text NOT NULL DEFAULT 'physical',
  ADD COLUMN IF NOT EXISTS requested_mode text,
  ADD COLUMN IF NOT EXISTS mode_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS verified_by uuid,
  ADD COLUMN IF NOT EXISTS verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS verification_note text;

ALTER TABLE public.school_learners DROP CONSTRAINT IF EXISTS school_learners_learning_mode_check;
ALTER TABLE public.school_learners ADD CONSTRAINT school_learners_learning_mode_check
  CHECK (learning_mode IN ('physical','online'));
ALTER TABLE public.school_learners DROP CONSTRAINT IF EXISTS school_learners_requested_mode_check;
ALTER TABLE public.school_learners ADD CONSTRAINT school_learners_requested_mode_check
  CHECK (requested_mode IS NULL OR requested_mode IN ('physical','online'));

UPDATE public.school_learners
   SET mode_started_at = coalesce(approved_at, created_at)
 WHERE mode_started_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_school_learners_school_mode_status
  ON public.school_learners (school_id, learning_mode, status);
CREATE INDEX IF NOT EXISTS idx_school_learners_learner_account
  ON public.school_learners ((coalesce(auth_user_id, user_id)));

CREATE TABLE IF NOT EXISTS public.school_learner_enrollment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid REFERENCES public.school_learners(id) ON DELETE SET NULL,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  learner_user_id uuid,
  event_type text NOT NULL,
  from_mode text,
  to_mode text,
  from_status text,
  to_status text,
  class_id uuid,
  class_name text,
  stream text,
  effective_at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.school_learner_enrollment_events TO authenticated;
GRANT ALL ON public.school_learner_enrollment_events TO service_role;
ALTER TABLE public.school_learner_enrollment_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "School admins and the learner read enrollment history" ON public.school_learner_enrollment_events;
CREATE POLICY "School admins and the learner read enrollment history"
  ON public.school_learner_enrollment_events FOR SELECT TO authenticated
  USING (learner_user_id = auth.uid() OR public.can_manage_school(school_id));

CREATE INDEX IF NOT EXISTS idx_enrollment_events_school ON public.school_learner_enrollment_events (school_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enrollment_events_enrollment ON public.school_learner_enrollment_events (enrollment_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enrollment_events_learner ON public.school_learner_enrollment_events (learner_user_id, created_at DESC);

INSERT INTO public.school_learner_enrollment_events
  (enrollment_id, school_id, learner_user_id, event_type, to_mode, to_status, class_id, class_name, stream, effective_at, note)
SELECT l.id, l.school_id, coalesce(l.auth_user_id, l.user_id), 'enrolled', l.learning_mode, l.status,
       l.class_id, l.class_name, l.stream, coalesce(l.approved_at, l.created_at), 'Existing enrollment recorded'
  FROM public.school_learners l
 WHERE NOT EXISTS (SELECT 1 FROM public.school_learner_enrollment_events e WHERE e.enrollment_id = l.id);

CREATE OR REPLACE FUNCTION public.school_learners_enrollment_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_trusted boolean := coalesce(current_setting('soma.enrollment_rpc', true), '') = 'on' OR auth.uid() IS NULL;
  v_learner uuid := coalesce(NEW.auth_user_id, NEW.user_id);
  v_meta jsonb;
  v_inviter uuid;
  v_conflict text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.school_id IS DISTINCT FROM OLD.school_id THEN
      RAISE EXCEPTION 'An enrollment cannot be moved to another school. Enroll the learner at the new school instead.'
        USING ERRCODE = '42501';
    END IF;
    IF auth.uid() IS NOT NULL AND (
         (OLD.auth_user_id IS NOT NULL AND NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id)
      OR (OLD.user_id IS NOT NULL AND NEW.user_id IS DISTINCT FROM OLD.user_id)) THEN
      RAISE EXCEPTION 'An enrollment cannot be reassigned to another SOMA account.' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NEW.invitation_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.invitation_id IS DISTINCT FROM OLD.invitation_id) THEN
    SELECT i.metadata, i.invited_by INTO v_meta, v_inviter
      FROM public.organization_invitations i
     WHERE i.id = NEW.invitation_id AND i.org_type = 'school'
       AND i.org_id = NEW.school_id AND i.role = 'learner';
    IF FOUND THEN
      NEW.learning_mode := CASE WHEN v_meta->>'learning_mode' = 'online' THEN 'online' ELSE 'physical' END;
      NEW.requested_mode := NULL;
      IF NEW.learning_mode = 'physical' THEN
        NEW.verified_by := v_inviter;
        NEW.verified_at := now();
        NEW.verification_note := coalesce(nullif(v_meta->>'verification_note', ''), 'Admitted through school invitation');
      END IF;
      IF TG_OP = 'UPDATE' AND NEW.learning_mode IS DISTINCT FROM OLD.learning_mode THEN
        NEW.mode_started_at := now();
      END IF;
      v_trusted := true;
    END IF;
  END IF;

  IF NOT v_trusted THEN
    IF TG_OP = 'UPDATE' AND (
         NEW.learning_mode IS DISTINCT FROM OLD.learning_mode
      OR NEW.requested_mode IS DISTINCT FROM OLD.requested_mode
      OR NEW.verified_by IS DISTINCT FROM OLD.verified_by
      OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
      OR NEW.mode_started_at IS DISTINCT FROM OLD.mode_started_at) THEN
      RAISE EXCEPTION 'Use the school''s enrollment actions to change a learner''s enrollment type.'
        USING ERRCODE = '42501';
    END IF;
    IF TG_OP = 'INSERT' THEN
      NEW.requested_mode := NULL;
      IF NEW.learning_mode = 'physical' AND NEW.status = 'active' THEN
        NEW.verified_by := auth.uid();
        NEW.verified_at := now();
        NEW.verification_note := coalesce(nullif(trim(NEW.verification_note), ''), 'Added by school administrator');
      ELSE
        NEW.verified_by := NULL; NEW.verified_at := NULL;
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.mode_started_at := coalesce(NEW.mode_started_at, NEW.approved_at, now());
  ELSIF OLD.status IN ('pending_request','pending_invite') AND NEW.status = 'active'
        AND NEW.mode_started_at IS NOT DISTINCT FROM OLD.mode_started_at THEN
    NEW.mode_started_at := now();
  END IF;

  IF NEW.status = 'active' AND NEW.learning_mode = 'physical' AND v_learner IS NOT NULL
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'active' OR OLD.learning_mode IS DISTINCT FROM 'physical') THEN
    SELECT s.name INTO v_conflict
      FROM public.school_learners l JOIN public.schools s ON s.id = l.school_id
     WHERE coalesce(l.auth_user_id, l.user_id) = v_learner
       AND l.id <> NEW.id AND l.school_id <> NEW.school_id
       AND l.status = 'active' AND l.learning_mode = 'physical'
     LIMIT 1;
    IF v_conflict IS NOT NULL THEN
      RAISE EXCEPTION 'This learner is still a physical learner at %. That physical enrollment must end (by the school or the learner) before a new physical enrollment can start. Online enrollment is still possible.', v_conflict
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_school_learner_enrollment_guard ON public.school_learners;
CREATE TRIGGER trg_school_learner_enrollment_guard
  BEFORE INSERT OR UPDATE ON public.school_learners
  FOR EACH ROW EXECUTE FUNCTION public.school_learners_enrollment_guard();

CREATE OR REPLACE FUNCTION public.log_school_learner_enrollment_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_type text;
  v_note text := nullif(current_setting('soma.enrollment_note', true), '');
  v_eff timestamptz := coalesce(nullif(current_setting('soma.enrollment_effective_at', true), '')::timestamptz, now());
BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.school_learner_enrollment_events
      (enrollment_id, school_id, learner_user_id, event_type, from_mode, from_status,
       class_id, class_name, stream, effective_at, actor_id, note)
    VALUES (NULL, OLD.school_id, coalesce(OLD.auth_user_id, OLD.user_id), 'removed', OLD.learning_mode, OLD.status,
            OLD.class_id, OLD.class_name, OLD.stream, now(), auth.uid(),
            'School relationship record removed; account and earlier history kept');
    RETURN OLD;
  END IF;
  IF TG_OP = 'INSERT' THEN
    v_type := CASE WHEN NEW.status = 'active' THEN 'enrolled'
                   WHEN NEW.status IN ('pending_request','pending_invite') THEN 'requested'
                   ELSE 'status_changed' END;
    INSERT INTO public.school_learner_enrollment_events
      (enrollment_id, school_id, learner_user_id, event_type, to_mode, to_status,
       class_id, class_name, stream, effective_at, actor_id, note)
    VALUES (NEW.id, NEW.school_id, coalesce(NEW.auth_user_id, NEW.user_id), v_type, NEW.learning_mode, NEW.status,
            NEW.class_id, NEW.class_name, NEW.stream, v_eff, auth.uid(), coalesce(v_note, NEW.request_note));
    RETURN NEW;
  END IF;

  IF NEW.learning_mode IS DISTINCT FROM OLD.learning_mode THEN
    v_type := 'mode_changed';
  ELSIF NEW.requested_mode IS NOT NULL AND NEW.requested_mode IS DISTINCT FROM OLD.requested_mode THEN
    v_type := 'mode_change_requested';
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    v_type := CASE WHEN OLD.status IN ('pending_request','pending_invite') AND NEW.status = 'active' THEN 'approved'
                   WHEN NEW.status = 'rejected' THEN 'rejected'
                   ELSE 'status_changed' END;
  ELSIF OLD.requested_mode IS NOT NULL AND NEW.requested_mode IS NULL THEN
    v_type := 'mode_change_declined';
  ELSIF NEW.class_id IS DISTINCT FROM OLD.class_id OR NEW.class_name IS DISTINCT FROM OLD.class_name
        OR NEW.stream IS DISTINCT FROM OLD.stream THEN
    v_type := 'class_changed';
  ELSE
    RETURN NEW;
  END IF;

  INSERT INTO public.school_learner_enrollment_events
    (enrollment_id, school_id, learner_user_id, event_type, from_mode, to_mode, from_status, to_status,
     class_id, class_name, stream, effective_at, actor_id, note)
  VALUES (NEW.id, NEW.school_id, coalesce(NEW.auth_user_id, NEW.user_id), v_type,
          OLD.learning_mode, coalesce(NEW.requested_mode, NEW.learning_mode), OLD.status, NEW.status,
          NEW.class_id, NEW.class_name, NEW.stream, v_eff, auth.uid(),
          coalesce(v_note, CASE WHEN v_type = 'mode_change_requested' THEN NEW.request_note END,
                   CASE WHEN v_type = 'rejected' THEN NEW.rejection_reason END));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_school_learner_enrollment_event ON public.school_learners;
CREATE TRIGGER trg_log_school_learner_enrollment_event
  AFTER INSERT OR UPDATE ON public.school_learners
  FOR EACH ROW EXECUTE FUNCTION public.log_school_learner_enrollment_event();
DROP TRIGGER IF EXISTS trg_log_school_learner_removed ON public.school_learners;
CREATE TRIGGER trg_log_school_learner_removed
  BEFORE DELETE ON public.school_learners
  FOR EACH ROW EXECUTE FUNCTION public.log_school_learner_enrollment_event();

CREATE OR REPLACE FUNCTION public._enrollment_action_begin(_note text, _effective_at timestamptz)
RETURNS void LANGUAGE sql SET search_path TO 'public' AS $$
  SELECT set_config('soma.enrollment_rpc', 'on', true),
         set_config('soma.enrollment_note', coalesce(nullif(trim(_note), ''), ''), true),
         set_config('soma.enrollment_effective_at', coalesce(_effective_at, now())::text, true);
$$;
CREATE OR REPLACE FUNCTION public._enrollment_action_end()
RETURNS void LANGUAGE sql SET search_path TO 'public' AS $$
  SELECT set_config('soma.enrollment_rpc', '', true),
         set_config('soma.enrollment_note', '', true),
         set_config('soma.enrollment_effective_at', '', true);
$$;
REVOKE ALL ON FUNCTION public._enrollment_action_begin(text, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._enrollment_action_end() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.change_learner_enrollment_mode(
  _enrollment_id uuid,
  _mode text,
  _effective_at timestamptz DEFAULT NULL,
  _note text DEFAULT NULL,
  _class_id uuid DEFAULT NULL,
  _class_name text DEFAULT NULL,
  _stream text DEFAULT NULL
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE r public.school_learners%ROWTYPE; v_school text;
BEGIN
  SELECT * INTO r FROM public.school_learners WHERE id = _enrollment_id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Enrollment not found'; END IF;
  IF NOT public.can_manage_school(r.school_id) THEN
    RAISE EXCEPTION 'Not authorized to manage this school''s learners' USING ERRCODE = '42501';
  END IF;
  IF _mode NOT IN ('physical','online') THEN RAISE EXCEPTION 'Invalid enrollment type %', _mode; END IF;
  IF r.status NOT IN ('active','suspended') THEN
    RAISE EXCEPTION 'Only current learners can change enrollment type';
  END IF;
  IF r.learning_mode = _mode THEN
    RAISE EXCEPTION 'This learner is already an % learner', _mode;
  END IF;
  IF _mode = 'physical' AND nullif(trim(coalesce(_note, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Record how the physical admission was verified (for example the admission number) before converting to a physical learner';
  END IF;
  IF _effective_at IS NOT NULL AND _effective_at > now() + interval '1 day' THEN
    RAISE EXCEPTION 'The effective date cannot be in the future';
  END IF;

  PERFORM public._enrollment_action_begin(_note, _effective_at);
  UPDATE public.school_learners
     SET learning_mode = _mode,
         requested_mode = NULL,
         mode_started_at = coalesce(_effective_at, now()),
         class_id = coalesce(_class_id, class_id),
         class_name = coalesce(nullif(trim(_class_name), ''), class_name),
         stream = coalesce(nullif(trim(_stream), ''), stream),
         verified_by = CASE WHEN _mode = 'physical' THEN auth.uid() ELSE verified_by END,
         verified_at = CASE WHEN _mode = 'physical' THEN now() ELSE verified_at END,
         verification_note = CASE WHEN _mode = 'physical' THEN trim(_note) ELSE verification_note END,
         updated_at = now()
   WHERE id = _enrollment_id;
  PERFORM public._enrollment_action_end();

  SELECT name INTO v_school FROM public.schools WHERE id = r.school_id;
  IF coalesce(r.auth_user_id, r.user_id) IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
    VALUES (coalesce(r.auth_user_id, r.user_id), 'school_enrollment_changed', r.school_id, 'school',
            v_school || CASE WHEN _mode = 'online' THEN ' changed your enrollment to Online Learner'
                             ELSE ' confirmed you as a Physical Learner' END);
  END IF;
  RETURN _mode;
END;
$$;

CREATE OR REPLACE FUNCTION public.request_enrollment_mode_change(_enrollment_id uuid, _mode text, _note text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE r public.school_learners%ROWTYPE; v_name text;
BEGIN
  SELECT * INTO r FROM public.school_learners WHERE id = _enrollment_id FOR UPDATE;
  IF r.id IS NULL OR coalesce(r.auth_user_id, r.user_id) IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Enrollment not found' USING ERRCODE = '42501';
  END IF;
  IF _mode NOT IN ('physical','online') THEN RAISE EXCEPTION 'Invalid enrollment type %', _mode; END IF;
  IF r.status <> 'active' THEN RAISE EXCEPTION 'Only an active enrollment can be changed'; END IF;
  IF r.learning_mode = _mode THEN RAISE EXCEPTION 'You are already an % learner here', _mode; END IF;
  IF r.requested_mode IS NOT NULL THEN RAISE EXCEPTION 'A change request is already waiting for the school'; END IF;

  PERFORM public._enrollment_action_begin(_note, now());
  IF _mode = 'online' THEN
    UPDATE public.school_learners
       SET status = 'pending_request', requested_mode = 'online', requested_at = now(),
           request_note = nullif(trim(_note), ''), updated_at = now()
     WHERE id = _enrollment_id;
    UPDATE public.school_members SET status = 'removed', updated_at = now()
     WHERE user_id = auth.uid() AND school_id = r.school_id AND role = 'learner';
  ELSE
    UPDATE public.school_learners
       SET requested_mode = 'physical', requested_at = now(),
           request_note = nullif(trim(_note), ''), updated_at = now()
     WHERE id = _enrollment_id;
  END IF;
  PERFORM public._enrollment_action_end();

  SELECT nullif(trim(coalesce(first_name,'')||' '||coalesce(last_name,'')),'') INTO v_name
    FROM public.profiles WHERE id = auth.uid();
  INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
  SELECT m.user_id, 'school_join_request', _enrollment_id, 'school_learner',
         coalesce(v_name, 'A learner') || CASE WHEN _mode = 'online'
           THEN ' left physical attendance and asked to continue as an Online Learner'
           ELSE ' asked to become a Physical Learner' END
    FROM public.school_members m
   WHERE m.school_id = r.school_id AND m.status = 'active' AND m.role IN ('owner','administrator');
  RETURN _mode;
END;
$$;

DROP FUNCTION IF EXISTS public.request_to_join_school(uuid, text, text);
CREATE OR REPLACE FUNCTION public.request_to_join_school(
  _school_id uuid, _class_name text DEFAULT NULL, _note text DEFAULT NULL, _mode text DEFAULT 'physical'
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_id uuid; v_name text; v_mode text := coalesce(nullif(_mode, ''), 'physical');
BEGIN
  IF v_mode NOT IN ('physical','online') THEN RAISE EXCEPTION 'Invalid enrollment type %', v_mode; END IF;
  IF NOT public.can_request_to_join_school(_school_id) THEN
    RAISE EXCEPTION 'You are not eligible to request to join this school';
  END IF;

  SELECT nullif(trim(coalesce(first_name,'')||' '||coalesce(last_name,'')),'')
    INTO v_name FROM public.profiles WHERE id = auth.uid();

  PERFORM public._enrollment_action_begin(_note, now());
  INSERT INTO public.school_learners (
    school_id, user_id, auth_user_id, full_name, class_name, status,
    enrollment_type, requested_at, request_note, learning_mode, requested_mode
  ) VALUES (
    _school_id, auth.uid(), auth.uid(), coalesce(v_name,'Learner'),
    nullif(trim(_class_name),''), 'pending_request', 'request', now(), nullif(trim(_note),''),
    v_mode, v_mode
  ) RETURNING id INTO v_id;
  PERFORM public._enrollment_action_end();

  INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
  SELECT m.user_id, 'school_join_request', v_id, 'school_learner',
         coalesce(v_name,'A learner') || ' requested to join your school as '
           || CASE WHEN v_mode = 'online' THEN 'an Online Learner' ELSE 'a Physical Learner' END
  FROM public.school_members m
  WHERE m.school_id = _school_id AND m.status = 'active' AND m.role IN ('owner','administrator');

  RETURN v_id;
END;
$$;

DROP FUNCTION IF EXISTS public.respond_to_join_request(uuid, boolean, uuid, text, text, text, text);
CREATE OR REPLACE FUNCTION public.respond_to_join_request(
  _enrollment_id uuid, _approve boolean,
  _class_id uuid DEFAULT NULL, _class_name text DEFAULT NULL, _level text DEFAULT NULL,
  _stream text DEFAULT NULL, _reason text DEFAULT NULL,
  _mode text DEFAULT NULL, _verification_note text DEFAULT NULL
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE r public.school_learners%ROWTYPE; v_code text; v_school text; v_mode text; v_learner uuid;
BEGIN
  SELECT * INTO r FROM public.school_learners WHERE id = _enrollment_id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF NOT public.can_manage_school(r.school_id) THEN
    RAISE EXCEPTION 'Not authorized to manage this school' USING ERRCODE = '42501';
  END IF;
  IF NOT (r.status = 'pending_request' OR (r.status IN ('active','suspended') AND r.requested_mode IS NOT NULL)) THEN
    RAISE EXCEPTION 'This request is no longer pending';
  END IF;

  SELECT school_code, name INTO v_code, v_school FROM public.schools WHERE id = r.school_id;
  v_learner := coalesce(r.auth_user_id, r.user_id);

  IF NOT _approve THEN
    PERFORM public._enrollment_action_begin(_reason, now());
    IF r.status = 'pending_request' THEN
      UPDATE public.school_learners
         SET status = CASE WHEN r.approved_at IS NOT NULL THEN 'left' ELSE 'rejected' END,
             ended_at = CASE WHEN r.approved_at IS NOT NULL THEN now() ELSE ended_at END,
             requested_mode = NULL,
             rejection_reason = nullif(trim(_reason),''),
             approved_by = auth.uid(), updated_at = now()
       WHERE id = _enrollment_id;
    ELSE
      UPDATE public.school_learners SET requested_mode = NULL, updated_at = now() WHERE id = _enrollment_id;
    END IF;
    PERFORM public._enrollment_action_end();

    IF v_learner IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
      VALUES (v_learner, 'school_join_response', r.school_id, 'school',
              v_school || CASE WHEN r.status = 'pending_request' AND r.approved_at IS NULL THEN ' declined your request to join'
                               ELSE ' declined your enrollment change request' END);
    END IF;
    RETURN 'rejected';
  END IF;

  v_mode := coalesce(nullif(_mode, ''), r.requested_mode, r.learning_mode);
  IF v_mode NOT IN ('physical','online') THEN RAISE EXCEPTION 'Invalid enrollment type %', v_mode; END IF;
  IF v_mode = 'physical' AND r.learning_mode IS DISTINCT FROM 'physical' OR (v_mode = 'physical' AND r.status = 'pending_request') THEN
    IF nullif(trim(coalesce(_verification_note, '')), '') IS NULL THEN
      RAISE EXCEPTION 'Record how the physical admission was verified (for example the admission number) before approving a physical learner';
    END IF;
  END IF;

  PERFORM public._enrollment_action_begin(coalesce(_verification_note, _reason), now());
  UPDATE public.school_learners
     SET status = CASE WHEN r.status = 'pending_request' THEN 'active' ELSE status END,
         learning_mode = v_mode,
         requested_mode = NULL,
         mode_started_at = CASE WHEN v_mode IS DISTINCT FROM r.learning_mode OR r.status = 'pending_request' THEN now() ELSE mode_started_at END,
         class_id = coalesce(_class_id, class_id),
         class_name = coalesce(nullif(trim(_class_name),''), class_name),
         level = coalesce(nullif(trim(_level),''), level),
         stream = coalesce(nullif(trim(_stream),''), stream),
         learner_uid = coalesce(learner_uid, public.generate_learner_uid(coalesce(v_code,'SCH'))),
         secret_code = coalesce(secret_code, public.generate_secret_code()),
         verified_by = CASE WHEN v_mode = 'physical' AND nullif(trim(coalesce(_verification_note,'')),'') IS NOT NULL THEN auth.uid() ELSE verified_by END,
         verified_at = CASE WHEN v_mode = 'physical' AND nullif(trim(coalesce(_verification_note,'')),'') IS NOT NULL THEN now() ELSE verified_at END,
         verification_note = CASE WHEN v_mode = 'physical' AND nullif(trim(coalesce(_verification_note,'')),'') IS NOT NULL THEN trim(_verification_note) ELSE verification_note END,
         approved_by = auth.uid(),
         approved_at = CASE WHEN r.status = 'pending_request' THEN now() ELSE approved_at END,
         ended_at = NULL, updated_at = now()
   WHERE id = _enrollment_id;
  PERFORM public._enrollment_action_end();

  IF v_learner IS NOT NULL THEN
    INSERT INTO public.school_members (user_id, school_id, role, status)
    VALUES (v_learner, r.school_id, 'learner', 'active')
    ON CONFLICT (user_id, school_id, role) DO UPDATE SET status = 'active', updated_at = now();

    INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
    VALUES (v_learner, 'school_join_response', r.school_id, 'school',
            v_school || ' approved you as ' || CASE WHEN v_mode = 'online' THEN 'an Online Learner' ELSE 'a Physical Learner' END);
  END IF;

  RETURN 'approved';
END;
$$;

DROP FUNCTION IF EXISTS public.school_join_requests(uuid);
CREATE OR REPLACE FUNCTION public.school_join_requests(_school_id uuid)
RETURNS TABLE(enrollment_id uuid, user_id uuid, full_name text, email text, phone text, avatar_url text,
              class_name text, request_note text, requested_at timestamptz,
              status text, learning_mode text, requested_mode text, request_kind text, stream text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT l.id, coalesce(l.auth_user_id, l.user_id), l.full_name, p.email, p.whatsapp,
         p.avatar_url, l.class_name, l.request_note, l.requested_at,
         l.status, l.learning_mode, l.requested_mode,
         CASE WHEN l.status = 'pending_request' AND l.approved_at IS NULL THEN 'join'
              WHEN l.status = 'pending_request' THEN 'continue_online'
              ELSE 'change_to_' || l.requested_mode END,
         l.stream
  FROM public.school_learners l
  LEFT JOIN public.profiles p ON p.id = coalesce(l.auth_user_id, l.user_id)
  WHERE l.school_id = _school_id
    AND (l.status = 'pending_request' OR (l.status IN ('active','suspended') AND l.requested_mode IS NOT NULL))
    AND public.can_manage_school(_school_id)
  ORDER BY l.requested_at DESC NULLS LAST;
$$;

DROP FUNCTION IF EXISTS public.invite_learner_to_school(uuid, uuid, text, text, text, text, uuid, text, text, text);
CREATE OR REPLACE FUNCTION public.invite_learner_to_school(
  _school_id uuid, _user_id uuid DEFAULT NULL, _email text DEFAULT NULL, _phone text DEFAULT NULL,
  _first_name text DEFAULT NULL, _last_name text DEFAULT NULL, _class_id uuid DEFAULT NULL,
  _class_name text DEFAULT NULL, _level text DEFAULT NULL, _stream text DEFAULT NULL,
  _mode text DEFAULT 'physical', _verification_note text DEFAULT NULL
) RETURNS TABLE(invitation_id uuid, token text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_email text := nullif(lower(trim(_email)),'');
  v_id uuid;
  v_token text;
  v_account_type text;
  v_existing uuid;
  v_mode text := coalesce(nullif(_mode, ''), 'physical');
BEGIN
  IF NOT public.can_manage_school(_school_id) THEN
    RAISE EXCEPTION 'Not authorized to invite learners for this school';
  END IF;
  IF v_mode NOT IN ('physical','online') THEN RAISE EXCEPTION 'Invalid enrollment type %', v_mode; END IF;

  IF _user_id IS NOT NULL THEN
    SELECT account_type INTO v_account_type FROM public.profiles WHERE id = _user_id;
    IF v_account_type = 'teacher' THEN
      RAISE EXCEPTION 'This account is registered as a teacher and cannot be invited as a learner';
    END IF;
    IF public.is_school_owner(_school_id, _user_id) THEN
      RAISE EXCEPTION 'The school owner cannot be enrolled as a learner of their own school';
    END IF;
    IF v_email IS NULL THEN
      SELECT lower(p.email) INTO v_email FROM public.profiles p WHERE p.id = _user_id;
    END IF;
  END IF;

  IF _user_id IS NULL AND v_email IS NULL THEN
    RAISE EXCEPTION 'An email address is required to invite a learner without an account';
  END IF;

  IF _user_id IS NULL AND v_email IS NOT NULL THEN
    SELECT u.id INTO v_existing FROM auth.users u WHERE lower(u.email) = v_email LIMIT 1;
    IF v_existing IS NULL THEN
      SELECT p.id INTO v_existing FROM public.profiles p WHERE lower(p.email) = v_email LIMIT 1;
    END IF;
    IF v_existing IS NOT NULL THEN
      RAISE EXCEPTION 'An account already exists with this email. Search for the learner and invite the existing account instead.';
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.school_learners l
    LEFT JOIN public.profiles p ON p.id = coalesce(l.auth_user_id, l.user_id)
    WHERE l.school_id = _school_id
      AND l.status IN ('pending_request','pending_invite','active','suspended')
      AND ((_user_id IS NOT NULL AND coalesce(l.auth_user_id, l.user_id) = _user_id)
        OR (v_email IS NOT NULL AND lower(p.email) = v_email))
  ) THEN
    RAISE EXCEPTION 'This learner already has a live enrollment with the school. Use "Change enrollment type" instead.';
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

  INSERT INTO public.organization_invitations (
    org_type, org_id, role, invited_by, email, phone, first_name, last_name, metadata
  ) VALUES (
    'school', _school_id, 'learner', auth.uid(), v_email, nullif(trim(_phone),''),
    _first_name, _last_name,
    jsonb_build_object('target_user_id', _user_id, 'class_id', _class_id,
                       'class_name', _class_name, 'level', _level, 'stream', _stream,
                       'learning_mode', v_mode,
                       'verification_note', nullif(trim(coalesce(_verification_note, '')), ''))
  ) RETURNING id, organization_invitations.token INTO v_id, v_token;

  IF _user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
    SELECT _user_id, 'school_invitation', v_id, 'organization_invitation',
           s.name || ' invited you to enroll as ' || CASE WHEN v_mode = 'online' THEN 'an Online Learner' ELSE 'a Physical Learner' END
    FROM public.schools s WHERE s.id = _school_id;
  END IF;

  RETURN QUERY SELECT v_id, v_token;
END;
$$;

DROP FUNCTION IF EXISTS public.my_school_enrollments();
CREATE OR REPLACE FUNCTION public.my_school_enrollments()
RETURNS TABLE(enrollment_id uuid, school_id uuid, school_name text, school_slug text, school_logo_url text,
              status text, learner_uid text, class_name text, level text, stream text,
              requested_at timestamptz, approved_at timestamptz, ended_at timestamptz, rejection_reason text,
              learning_mode text, requested_mode text, mode_started_at timestamptz)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT l.id, s.id, s.name, s.slug, s.logo_url, l.status, l.learner_uid, l.class_name,
         l.level, l.stream, l.requested_at, l.approved_at, l.ended_at, l.rejection_reason,
         l.learning_mode, l.requested_mode, l.mode_started_at
  FROM public.school_learners l
  JOIN public.schools s ON s.id = l.school_id
  WHERE coalesce(l.auth_user_id, l.user_id) = auth.uid()
  ORDER BY (l.status = 'active') DESC, l.created_at DESC;
$$;

CREATE OR REPLACE FUNCTION public.school_enrollment_stats(_school_id uuid)
RETURNS TABLE(physical_active integer, online_active integer, pending integer, former integer,
              suspended integer, unique_learners integer)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH enr AS (
    SELECT coalesce(coalesce(auth_user_id, user_id)::text, 'row:' || id::text) AS k, *
      FROM public.school_learners WHERE school_id = _school_id
  ), live AS (
    SELECT DISTINCT k FROM enr WHERE status IN ('active','suspended','pending_request','pending_invite')
  )
  SELECT
    (SELECT count(DISTINCT k) FROM enr WHERE status = 'active' AND learning_mode = 'physical')::int,
    (SELECT count(DISTINCT k) FROM enr WHERE status = 'active' AND learning_mode = 'online')::int,
    (SELECT count(DISTINCT k) FROM enr WHERE status IN ('pending_request','pending_invite')
        OR (status IN ('active','suspended') AND requested_mode IS NOT NULL))::int,
    (SELECT count(DISTINCT k) FROM enr WHERE status IN ('ended','left','graduated')
        AND k NOT IN (SELECT k FROM live))::int,
    (SELECT count(DISTINCT k) FROM enr WHERE status = 'suspended')::int,
    (SELECT count(DISTINCT k) FROM enr WHERE status IN ('active','suspended'))::int
  WHERE public.can_manage_school(_school_id);
$$;

DROP FUNCTION IF EXISTS public.get_teacher_learners(uuid);
CREATE OR REPLACE FUNCTION public.get_teacher_learners(_school_id uuid)
RETURNS TABLE(id uuid, full_name text, learner_uid text, class_id uuid, class_name text, stream text, level text,
              gender text, status text, auth_user_id uuid, user_id uuid, created_at timestamptz, avatar_url text,
              learning_mode text, mode_started_at timestamptz)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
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
           l.stream, l.level, l.gender, l.status, l.auth_user_id, l.user_id, l.created_at,
           p.avatar_url, l.learning_mode, l.mode_started_at
      FROM public.school_learners l
      LEFT JOIN public.school_classes c ON c.id = l.class_id
      LEFT JOIN public.profiles p ON p.id = coalesce(l.auth_user_id, l.user_id)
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

CREATE OR REPLACE FUNCTION public.learner_can_access_school_item(_school_id uuid, _class_id uuid, _class_name text)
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

DROP POLICY IF EXISTS "Learners view school resources" ON public.school_resources;
CREATE POLICY "Learners view school resources" ON public.school_resources
  FOR SELECT
  USING (is_public = true OR public.learner_can_access_school_item(school_id, class_id, class_name));

DROP POLICY IF EXISTS "Active quizzes visible to school learners" ON public.school_quizzes;
CREATE POLICY "Active quizzes visible to school learners" ON public.school_quizzes
  FOR SELECT
  USING (is_active = true AND public.learner_can_access_school_item(school_id, class_id, class_name));

GRANT EXECUTE ON FUNCTION public.change_learner_enrollment_mode(uuid, text, timestamptz, text, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_enrollment_mode_change(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_to_join_school(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_join_request(uuid, boolean, uuid, text, text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_join_requests(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.invite_learner_to_school(uuid, uuid, text, text, text, text, uuid, text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_school_enrollments() TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_enrollment_stats(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_teacher_learners(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.learner_can_access_school_item(uuid, uuid, text) TO anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.change_learner_enrollment_mode(uuid, text, timestamptz, text, uuid, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.request_enrollment_mode_change(uuid, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.respond_to_join_request(uuid, boolean, uuid, text, text, text, text, text, text) FROM anon;