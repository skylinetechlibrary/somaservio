ALTER TABLE public.school_teacher_employments
  ADD COLUMN IF NOT EXISTS class_names text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS streams text[] NOT NULL DEFAULT '{}'::text[];

CREATE OR REPLACE FUNCTION public.invite_teacher_to_school(
  _school_id uuid,
  _user_id uuid DEFAULT NULL::uuid,
  _email text DEFAULT NULL::text,
  _phone text DEFAULT NULL::text,
  _first_name text DEFAULT NULL::text,
  _last_name text DEFAULT NULL::text,
  _role_title text DEFAULT NULL::text,
  _department text DEFAULT NULL::text,
  _subjects text[] DEFAULT NULL::text[],
  _class_names text[] DEFAULT NULL::text[],
  _streams text[] DEFAULT NULL::text[]
)
RETURNS TABLE(invitation_id uuid, token text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_email text := nullif(lower(trim(_email)), '');
  v_id uuid;
  v_token text;
  v_account_type text;
  v_existing uuid;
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

  -- Inviting as a "new user" but the email already belongs to a SOMA account
  IF _user_id IS NULL AND v_email IS NOT NULL THEN
    SELECT u.id INTO v_existing FROM auth.users u WHERE lower(u.email) = v_email LIMIT 1;
    IF v_existing IS NULL THEN
      SELECT p.id INTO v_existing FROM public.profiles p WHERE lower(p.email) = v_email LIMIT 1;
    END IF;
    IF v_existing IS NOT NULL THEN
      RAISE EXCEPTION 'An account already exists with this email. Search for the user and invite the existing account instead.';
    END IF;
  END IF;

  -- Already employed / invited at this school (by account or by email)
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

  INSERT INTO public.organization_invitations (
    org_type, org_id, role, invited_by, email, phone, first_name, last_name, metadata
  ) VALUES (
    'school', _school_id, 'teacher', auth.uid(), v_email, nullif(trim(_phone),''),
    _first_name, _last_name,
    jsonb_build_object(
      'target_user_id', _user_id,
      'role_title', _role_title,
      'department', _department,
      'subjects', to_jsonb(coalesce(_subjects, '{}'::text[])),
      'class_names', to_jsonb(coalesce(_class_names, '{}'::text[])),
      'streams', to_jsonb(coalesce(_streams, '{}'::text[]))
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

CREATE OR REPLACE FUNCTION public.invite_learner_to_school(
  _school_id uuid,
  _user_id uuid DEFAULT NULL::uuid,
  _email text DEFAULT NULL::text,
  _phone text DEFAULT NULL::text,
  _first_name text DEFAULT NULL::text,
  _last_name text DEFAULT NULL::text,
  _class_id uuid DEFAULT NULL::uuid,
  _class_name text DEFAULT NULL::text,
  _level text DEFAULT NULL::text,
  _stream text DEFAULT NULL::text
)
RETURNS TABLE(invitation_id uuid, token text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_email text := nullif(lower(trim(_email)),'');
  v_id uuid;
  v_token text;
  v_account_type text;
  v_existing uuid;
BEGIN
  IF NOT (public.can_manage_school(_school_id) OR public.has_role(auth.uid(),'admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized to invite learners for this school';
  END IF;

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
    LEFT JOIN public.profiles p ON p.id = COALESCE(l.auth_user_id, l.user_id)
    WHERE l.school_id = _school_id
      AND l.status IN ('pending_request','pending_invite','active','suspended')
      AND ((_user_id IS NOT NULL AND COALESCE(l.auth_user_id, l.user_id) = _user_id)
        OR (v_email IS NOT NULL AND lower(p.email) = v_email))
  ) THEN
    RAISE EXCEPTION 'This learner already has a live enrollment with the school';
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
                       'class_name', _class_name, 'level', _level, 'stream', _stream)
  ) RETURNING id, organization_invitations.token INTO v_id, v_token;

  IF _user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
    SELECT _user_id, 'school_invitation', v_id, 'organization_invitation',
           s.name || ' invited you to enroll as a learner'
    FROM public.schools s WHERE s.id = _school_id;
  END IF;

  RETURN QUERY SELECT v_id, v_token;
END; $function$;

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