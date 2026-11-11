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
END; $function$
;
