
CREATE OR REPLACE FUNCTION public.invite_teacher_to_school(_school_id uuid, _user_id uuid DEFAULT NULL::uuid, _email text DEFAULT NULL::text, _phone text DEFAULT NULL::text, _first_name text DEFAULT NULL::text, _last_name text DEFAULT NULL::text, _role_title text DEFAULT NULL::text, _department text DEFAULT NULL::text, _subjects text[] DEFAULT NULL::text[])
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
  END IF;

  IF _user_id IS NOT NULL AND v_email IS NULL THEN
    SELECT lower(p.email) INTO v_email FROM public.profiles p WHERE p.id = _user_id;
  END IF;

  IF _user_id IS NULL AND v_email IS NULL THEN
    RAISE EXCEPTION 'An email address is required to invite a teacher without an account';
  END IF;

  IF _user_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.school_teacher_employments e
    WHERE e.user_id = _user_id AND e.school_id = _school_id
      AND e.status IN ('pending_invite','pending','active','suspended')
  ) THEN
    RAISE EXCEPTION 'This teacher already has a live relationship with the school';
  END IF;

  UPDATE public.organization_invitations
     SET status = 'cancelled', updated_at = now()
   WHERE org_type = 'school' AND org_id = _school_id AND status = 'pending'
     AND (
       (_user_id IS NOT NULL AND accepted_by_user_id IS NULL AND lower(email) = v_email)
       OR (v_email IS NOT NULL AND lower(email) = v_email)
     );

  INSERT INTO public.organization_invitations (
    org_type, org_id, role, invited_by, email, phone, first_name, last_name, metadata
  ) VALUES (
    'school', _school_id, 'teacher', auth.uid(), v_email, nullif(trim(_phone),''),
    _first_name, _last_name,
    jsonb_build_object(
      'target_user_id', _user_id,
      'role_title', _role_title,
      'department', _department,
      'subjects', to_jsonb(coalesce(_subjects, '{}'::text[]))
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

CREATE OR REPLACE FUNCTION public.invite_learner_to_school(_school_id uuid, _user_id uuid DEFAULT NULL::uuid, _email text DEFAULT NULL::text, _phone text DEFAULT NULL::text, _first_name text DEFAULT NULL::text, _last_name text DEFAULT NULL::text, _class_id uuid DEFAULT NULL::uuid, _class_name text DEFAULT NULL::text, _level text DEFAULT NULL::text, _stream text DEFAULT NULL::text)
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
  END IF;

  IF _user_id IS NOT NULL AND v_email IS NULL THEN
    SELECT lower(p.email) INTO v_email FROM public.profiles p WHERE p.id = _user_id;
  END IF;
  IF _user_id IS NULL AND v_email IS NULL THEN
    RAISE EXCEPTION 'An email address is required to invite a learner without an account';
  END IF;

  IF _user_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.school_learners l
    WHERE COALESCE(l.auth_user_id, l.user_id) = _user_id AND l.school_id = _school_id
      AND l.status IN ('pending_request','pending_invite','active','suspended')
  ) THEN
    RAISE EXCEPTION 'This learner already has a live enrollment with the school';
  END IF;

  UPDATE public.organization_invitations
     SET status = 'cancelled', updated_at = now()
   WHERE org_type = 'school' AND org_id = _school_id AND role = 'learner'
     AND status = 'pending' AND v_email IS NOT NULL AND lower(email) = v_email;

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
