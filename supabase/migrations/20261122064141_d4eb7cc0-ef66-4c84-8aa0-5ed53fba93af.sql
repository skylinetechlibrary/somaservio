-- School invitation eligibility: one shared rule set used when inviting,
-- when accepting, and by guards on the invitation and membership tables.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;

-- Primary / Secondary band of an education level (NULL = not banded).
CREATE OR REPLACE FUNCTION private.education_band(_level text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN _level IS NULL OR btrim(_level) = '' THEN NULL
    WHEN lower(_level) LIKE '%primary%' THEN 'primary'
    WHEN lower(_level) LIKE '%secondary%' OR lower(_level) IN ('cambridge_advanced', 'a_level', 'o_level') THEN 'secondary'
    ELSE NULL
  END
$$;

-- Registered teacher or currently working as a teacher at any school.
CREATE OR REPLACE FUNCTION private.is_teacher_account(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _user_id IS NOT NULL AND (
    coalesce((SELECT p.account_type = 'teacher' FROM public.profiles p WHERE p.id = _user_id), false)
    OR EXISTS (SELECT 1 FROM public.school_teacher_employments e
               WHERE e.user_id = _user_id AND e.status IN ('active', 'suspended'))
    OR EXISTS (SELECT 1 FROM public.school_teachers t
               WHERE t.user_id = _user_id AND coalesce(t.status, 'active') IN ('active', 'suspended'))
  )
$$;

-- Returns why _user_id may not join _school_id as _role ('learner' or teacher), or NULL when allowed.
CREATE OR REPLACE FUNCTION private.school_invitation_block_reason(_school_id uuid, _role text, _user_id uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_learner boolean := lower(coalesce(_role, '')) = 'learner';
  v_role_label text := CASE WHEN lower(coalesce(_role, '')) = 'learner' THEN 'learner' ELSE 'teacher' END;
  v_account_type text;
  v_profile_level text;
  v_school_band text;
  v_learner_band text;
BEGIN
  IF _user_id IS NULL OR _school_id IS NULL THEN RETURN NULL; END IF;

  SELECT p.account_type, p.education_level INTO v_account_type, v_profile_level
    FROM public.profiles p WHERE p.id = _user_id;

  -- Rule 3: school administrator / owner accounts.
  IF public.school_admin_owns_school(_user_id, _school_id) THEN
    RETURN format('The school owner cannot be invited as a %s of their own school.', v_role_label);
  END IF;
  IF public.is_school_admin_account(_user_id) OR coalesce(v_account_type, '') = 'school_owner' THEN
    RETURN 'This account is a school administrator account. School administrators cannot be invited as a teacher or learner by another school.';
  END IF;

  IF v_learner THEN
    -- Rule 1: teacher accounts cannot become learners.
    IF private.is_teacher_account(_user_id) THEN
      RETURN 'This account is registered as a teacher and cannot be invited as a learner. Teacher accounts can only join schools as teachers.';
    END IF;

    -- Rule 4: Primary and Secondary learners stay at their own level.
    v_school_band := private.education_band((SELECT s.education_level FROM public.schools s WHERE s.id = _school_id));
    IF v_school_band IS NOT NULL THEN
      v_learner_band := private.education_band(v_profile_level);
      IF v_learner_band IS NOT NULL AND v_learner_band <> v_school_band THEN
        RETURN format('This learner is registered at %s level and cannot be invited into a %s school. Primary and Secondary learners can only join schools at their own level.',
                      initcap(v_learner_band), initcap(v_school_band));
      END IF;
      SELECT private.education_band(s.education_level) INTO v_learner_band
        FROM public.school_learners l
        JOIN public.schools s ON s.id = l.school_id
       WHERE coalesce(l.auth_user_id, l.user_id) = _user_id
         AND l.school_id <> _school_id
         AND l.status IN ('active', 'suspended')
         AND private.education_band(s.education_level) IS NOT NULL
         AND private.education_band(s.education_level) <> v_school_band
       LIMIT 1;
      IF v_learner_band IS NOT NULL THEN
        RETURN format('This learner is enrolled in a %s school and cannot be invited into a %s school. Primary and Secondary learners can only join schools at their own level.',
                      initcap(v_learner_band), initcap(v_school_band));
      END IF;
    END IF;
  ELSE
    -- Rule 2: learner accounts cannot become teachers. (Rule 5: teachers may join any level.)
    IF public.is_learner_account(_user_id) THEN
      RETURN 'This account is registered as a learner and cannot be invited as a teacher. Learner accounts can only join schools as learners.';
    END IF;
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.education_band(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_teacher_account(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.school_invitation_block_reason(uuid, text, uuid) FROM PUBLIC;

-- Guard: every pending school invitation (RPC or direct insert) must be eligible.
CREATE OR REPLACE FUNCTION public.enforce_invitation_eligibility()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_target uuid;
  v_reason text;
BEGIN
  IF NEW.org_type IS DISTINCT FROM 'school' OR NEW.status IS DISTINCT FROM 'pending' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE'
     AND OLD.status = 'pending'
     AND NEW.org_id IS NOT DISTINCT FROM OLD.org_id
     AND NEW.role IS NOT DISTINCT FROM OLD.role
     AND lower(coalesce(NEW.email, '')) = lower(coalesce(OLD.email, ''))
     AND (NEW.metadata->>'target_user_id') IS NOT DISTINCT FROM (OLD.metadata->>'target_user_id') THEN
    RETURN NEW; -- unchanged invitee: history is preserved, acceptance re-checks
  END IF;

  v_target := nullif(NEW.metadata->>'target_user_id', '')::uuid;
  IF v_target IS NULL AND NEW.email IS NOT NULL THEN
    SELECT u.id INTO v_target FROM auth.users u WHERE lower(u.email) = lower(NEW.email) LIMIT 1;
    IF v_target IS NULL THEN
      SELECT p.id INTO v_target FROM public.profiles p WHERE lower(p.email) = lower(NEW.email) LIMIT 1;
    END IF;
  END IF;

  v_reason := private.school_invitation_block_reason(NEW.org_id, NEW.role, v_target);
  IF v_reason IS NOT NULL THEN
    RAISE EXCEPTION '%', v_reason USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_invitation_eligibility ON public.organization_invitations;
CREATE TRIGGER trg_invitation_eligibility
  BEFORE INSERT OR UPDATE ON public.organization_invitations
  FOR EACH ROW EXECUTE FUNCTION public.enforce_invitation_eligibility();

-- Guard: new (or re-opened) learner / teacher relationships must also be eligible,
-- so direct inserts cannot bypass the invitation rules. Existing rows are untouched.
CREATE OR REPLACE FUNCTION public.enforce_school_role_eligibility()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_row jsonb := to_jsonb(NEW);
  v_old jsonb;
  v_uid uuid;
  v_role text;
  v_ended text[] := ARRAY['ended','left','graduated','rejected','removed','declined','cancelled','inactive','transferred'];
  v_reason text;
BEGIN
  v_uid := coalesce(nullif(v_row->>'auth_user_id', '')::uuid, nullif(v_row->>'user_id', '')::uuid);
  IF v_uid IS NULL THEN RETURN NEW; END IF;

  v_role := CASE TG_TABLE_NAME
              WHEN 'school_learners' THEN 'learner'
              WHEN 'school_members' THEN v_row->>'role'
              ELSE 'teacher' END;
  IF v_role IS NULL OR v_role NOT IN ('learner', 'teacher') THEN RETURN NEW; END IF;
  IF coalesce(v_row->>'status', 'active') = ANY (v_ended) THEN RETURN NEW; END IF;

  IF TG_OP = 'UPDATE' THEN
    v_old := to_jsonb(OLD);
    IF coalesce(nullif(v_old->>'auth_user_id', '')::uuid, nullif(v_old->>'user_id', '')::uuid) IS NOT DISTINCT FROM v_uid
       AND NOT (coalesce(v_old->>'status', 'active') = ANY (v_ended))
       AND (v_old->>'role') IS NOT DISTINCT FROM (v_row->>'role')
       AND (v_old->>'school_id') IS NOT DISTINCT FROM (v_row->>'school_id') THEN
      RETURN NEW; -- same live relationship: keep existing records as they are
    END IF;
  END IF;

  v_reason := private.school_invitation_block_reason(nullif(v_row->>'school_id', '')::uuid, v_role, v_uid);
  IF v_reason IS NOT NULL THEN
    RAISE EXCEPTION '%', v_reason USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_school_role_eligibility ON public.school_learners;
CREATE TRIGGER trg_school_role_eligibility BEFORE INSERT OR UPDATE ON public.school_learners
  FOR EACH ROW EXECUTE FUNCTION public.enforce_school_role_eligibility();
DROP TRIGGER IF EXISTS trg_school_role_eligibility ON public.school_teacher_employments;
CREATE TRIGGER trg_school_role_eligibility BEFORE INSERT OR UPDATE ON public.school_teacher_employments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_school_role_eligibility();
DROP TRIGGER IF EXISTS trg_school_role_eligibility ON public.school_teachers;
CREATE TRIGGER trg_school_role_eligibility BEFORE INSERT OR UPDATE ON public.school_teachers
  FOR EACH ROW EXECUTE FUNCTION public.enforce_school_role_eligibility();
DROP TRIGGER IF EXISTS trg_school_role_eligibility ON public.school_members;
CREATE TRIGGER trg_school_role_eligibility BEFORE INSERT OR UPDATE ON public.school_members
  FOR EACH ROW EXECUTE FUNCTION public.enforce_school_role_eligibility();

-- School staff: check several existing accounts before sending invitations.
CREATE OR REPLACE FUNCTION public.school_invitation_eligibility(_school_id uuid, _role text, _user_ids uuid[])
RETURNS TABLE(user_id uuid, reason text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.can_manage_school(_school_id) OR public.has_role(auth.uid(), 'admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized to invite people for this school';
  END IF;
  RETURN QUERY
    SELECT u.id, private.school_invitation_block_reason(_school_id, _role, u.id)
      FROM (SELECT DISTINCT x AS id FROM unnest(coalesce(_user_ids, '{}'::uuid[])) AS x LIMIT 50) u;
END;
$$;
REVOKE ALL ON FUNCTION public.school_invitation_eligibility(uuid, text, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_invitation_eligibility(uuid, text, uuid[]) TO authenticated;

-- Invitee: why the signed-in account may not accept this invitation (NULL = can accept).
CREATE OR REPLACE FUNCTION public.my_invitation_eligibility(_token text)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  inv public.organization_invitations%ROWTYPE;
  v_uid uuid := auth.uid();
  v_email text;
BEGIN
  IF v_uid IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO inv FROM public.organization_invitations WHERE token = _token AND org_type = 'school';
  IF inv.id IS NULL OR inv.status <> 'pending' THEN RETURN NULL; END IF;
  SELECT lower(email::text) INTO v_email FROM auth.users WHERE id = v_uid;
  IF NOT (nullif(inv.metadata->>'target_user_id', '')::uuid = v_uid OR lower(inv.email) = v_email) THEN
    RETURN NULL;
  END IF;
  RETURN private.school_invitation_block_reason(inv.org_id, inv.role, v_uid);
END;
$$;
REVOKE ALL ON FUNCTION public.my_invitation_eligibility(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_invitation_eligibility(text) TO authenticated;

-- Accepting re-validates the same rules before any identity change.
CREATE OR REPLACE FUNCTION public.apply_invitation_identity(_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  inv public.organization_invitations%ROWTYPE;
  v_uid uuid := auth.uid();
  v_level text;
  v_role text;
  v_reason text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'You must be signed in'; END IF;
  SELECT * INTO inv FROM public.organization_invitations WHERE token = _token;
  IF inv.id IS NULL THEN RAISE EXCEPTION 'Invitation not found'; END IF;
  IF inv.expires_at < now() THEN RAISE EXCEPTION 'This invitation has expired or has already been used. Please request a new invitation.'; END IF;
  IF inv.status <> 'pending' THEN RAISE EXCEPTION 'This invitation has expired or has already been used. Please request a new invitation.'; END IF;

  v_reason := private.school_invitation_block_reason(inv.org_id, inv.role, v_uid);
  IF v_reason IS NOT NULL THEN RAISE EXCEPTION '%', v_reason USING ERRCODE = 'check_violation'; END IF;

  v_role := CASE WHEN inv.role = 'learner' THEN 'learner' ELSE 'teacher' END;

  SELECT COALESCE(p.education_level, s.education_level) INTO v_level
    FROM public.schools s
    LEFT JOIN public.profiles p ON p.id = inv.invited_by
   WHERE s.id = inv.org_id;

  PERFORM set_config('app.invite_apply', 'on', true);
  UPDATE public.profiles
     SET education_level = COALESCE(education_level, v_level),
         account_type = CASE WHEN account_type IS NULL OR account_type IN ('other','') THEN v_role ELSE account_type END,
         updated_at = now()
   WHERE id = v_uid;
  PERFORM set_config('app.invite_apply', 'off', true);

  RETURN jsonb_build_object('account_type', v_role, 'education_level', v_level);
END;
$function$;

-- Same rules when the invitee accepts.
CREATE OR REPLACE FUNCTION public.respond_to_invitation(_token text, _accept boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  inv public.organization_invitations%ROWTYPE;
  v_uid uuid := auth.uid();
  v_user_email text; v_target uuid; v_code text; v_name text;
  v_subjects text[]; v_classes text[]; v_streams text[];
  v_reason text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'You must be signed in to respond to an invitation'; END IF;

  SELECT * INTO inv FROM public.organization_invitations WHERE token = _token;
  IF inv.id IS NULL THEN RAISE EXCEPTION 'Invitation not found'; END IF;
  IF inv.status <> 'pending' THEN RAISE EXCEPTION 'This invitation is no longer pending'; END IF;
  IF inv.expires_at < now() THEN
    UPDATE public.organization_invitations SET status='expired', updated_at=now() WHERE id = inv.id;
    RAISE EXCEPTION 'This invitation has expired';
  END IF;

  SELECT lower(email::text) INTO v_user_email FROM auth.users WHERE id = v_uid;
  v_target := nullif(inv.metadata->>'target_user_id','')::uuid;

  IF v_target IS NOT NULL AND v_target <> v_uid THEN
    RAISE EXCEPTION 'This invitation belongs to another account';
  END IF;
  IF v_target IS NULL AND inv.email IS NOT NULL AND lower(inv.email) <> v_user_email THEN
    RAISE EXCEPTION 'Sign in with % to accept this invitation', inv.email;
  END IF;

  IF _accept THEN
    v_reason := private.school_invitation_block_reason(inv.org_id, inv.role, v_uid);
    IF v_reason IS NOT NULL THEN RAISE EXCEPTION '%', v_reason USING ERRCODE = 'check_violation'; END IF;
  END IF;

  IF NOT _accept THEN
    UPDATE public.organization_invitations
       SET status='declined', accepted_by_user_id=v_uid, updated_at=now() WHERE id = inv.id;
    RETURN 'declined';
  END IF;

  IF inv.role = 'learner' THEN
    SELECT school_code INTO v_code FROM public.schools WHERE id = inv.org_id;
    SELECT nullif(trim(coalesce(first_name,'')||' '||coalesce(last_name,'')),'')
      INTO v_name FROM public.profiles WHERE id = v_uid;

    UPDATE public.school_learners
       SET status = 'active',
           class_id   = COALESCE(nullif(inv.metadata->>'class_id','')::uuid, class_id),
           class_name = COALESCE(nullif(inv.metadata->>'class_name',''), class_name),
           level      = COALESCE(nullif(inv.metadata->>'level',''), level),
           stream     = COALESCE(nullif(inv.metadata->>'stream',''), stream),
           learner_uid = COALESCE(learner_uid, public.generate_learner_uid(COALESCE(v_code,'SCH'))),
           secret_code = COALESCE(secret_code, public.generate_secret_code()),
           invitation_id = inv.id, ended_at = NULL, approved_at = now(), updated_at = now()
     WHERE school_id = inv.org_id
       AND COALESCE(auth_user_id, user_id) = v_uid
       AND status IN ('pending_request','pending_invite','suspended','active');

    IF NOT FOUND THEN
      INSERT INTO public.school_learners (
        school_id, user_id, auth_user_id, full_name, class_id, class_name, level, stream,
        status, enrollment_type, learner_uid, secret_code, invitation_id, approved_at
      ) VALUES (
        inv.org_id, v_uid, v_uid,
        COALESCE(v_name, nullif(trim(coalesce(inv.first_name,'')||' '||coalesce(inv.last_name,'')),''), 'Learner'),
        nullif(inv.metadata->>'class_id','')::uuid, nullif(inv.metadata->>'class_name',''),
        nullif(inv.metadata->>'level',''), nullif(inv.metadata->>'stream',''),
        'active', 'invite', public.generate_learner_uid(COALESCE(v_code,'SCH')),
        public.generate_secret_code(), inv.id, now()
      );
    END IF;

    INSERT INTO public.school_members (user_id, school_id, role, status)
    VALUES (v_uid, inv.org_id, 'learner', 'active')
    ON CONFLICT (user_id, school_id, role) DO UPDATE SET status='active', updated_at=now();
  ELSE
    v_subjects := ARRAY(SELECT jsonb_array_elements_text(coalesce(inv.metadata->'subjects','[]'::jsonb)));
    v_classes  := ARRAY(SELECT jsonb_array_elements_text(coalesce(inv.metadata->'class_names','[]'::jsonb)));
    v_streams  := ARRAY(SELECT jsonb_array_elements_text(coalesce(inv.metadata->'streams','[]'::jsonb)));

    UPDATE public.school_teacher_employments
       SET status='active',
           role_title = coalesce(inv.metadata->>'role_title', role_title),
           department = coalesce(inv.metadata->>'department', department),
           subjects = CASE WHEN array_length(v_subjects,1) > 0 THEN v_subjects ELSE subjects END,
           class_names = CASE WHEN array_length(v_classes,1) > 0 THEN v_classes ELSE class_names END,
           streams = CASE WHEN array_length(v_streams,1) > 0 THEN v_streams ELSE streams END,
           invitation_id = inv.id, ended_at = NULL, updated_at = now()
     WHERE user_id = v_uid AND school_id = inv.org_id
       AND status IN ('pending_invite','pending','suspended','active');

    IF NOT FOUND THEN
      INSERT INTO public.school_teacher_employments (
        school_id, user_id, status, role_title, department, subjects, class_names, streams,
        started_at, invited_by, invitation_id
      ) VALUES (
        inv.org_id, v_uid, 'active', inv.metadata->>'role_title', inv.metadata->>'department',
        v_subjects, v_classes, v_streams, now(), inv.invited_by, inv.id
      );
    END IF;

    INSERT INTO public.school_members (user_id, school_id, role, status)
    VALUES (v_uid, inv.org_id, 'teacher', 'active')
    ON CONFLICT (user_id, school_id, role) DO UPDATE SET status='active', updated_at=now();
  END IF;

  UPDATE public.organization_invitations
     SET status='accepted', accepted_by_user_id=v_uid, accepted_at=now(), updated_at=now()
   WHERE id = inv.id;

  IF inv.invited_by IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
    SELECT inv.invited_by, 'school_invitation_accepted', inv.org_id, 'school',
           coalesce(nullif(trim(coalesce(p.first_name,'')||' '||coalesce(p.last_name,'')),''),'Someone')
           || ' accepted your school invitation'
    FROM public.profiles p WHERE p.id = v_uid;
  END IF;

  RETURN 'accepted';
END; $function$;