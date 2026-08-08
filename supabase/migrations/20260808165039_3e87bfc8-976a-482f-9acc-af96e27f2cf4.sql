
-- ============ 1. EXTEND EXISTING ENROLLMENT TABLE (school_learners) ============
ALTER TABLE public.school_learners
  ADD COLUMN IF NOT EXISTS stream text,
  ADD COLUMN IF NOT EXISTS level text,
  ADD COLUMN IF NOT EXISTS requested_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_by uuid,
  ADD COLUMN IF NOT EXISTS ended_at timestamptz,
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS request_note text,
  ADD COLUMN IF NOT EXISTS invitation_id uuid;

ALTER TABLE public.school_learners DROP CONSTRAINT IF EXISTS school_learners_status_check;
ALTER TABLE public.school_learners ADD CONSTRAINT school_learners_status_check
  CHECK (status = ANY (ARRAY['pending_request','pending_invite','active','suspended','graduated','rejected','ended','left']));

ALTER TABLE public.school_learners DROP CONSTRAINT IF EXISTS school_learners_enrollment_type_check;
ALTER TABLE public.school_learners ADD CONSTRAINT school_learners_enrollment_type_check
  CHECK (enrollment_type = ANY (ARRAY['internal','application','request','invite']));

-- learner_uid is only issued on activation
ALTER TABLE public.school_learners ALTER COLUMN learner_uid DROP NOT NULL;

-- One live enrollment per (school, learner); history rows stay untouched.
DROP INDEX IF EXISTS public.uq_school_learner_live;
CREATE UNIQUE INDEX uq_school_learner_live
  ON public.school_learners (school_id, COALESCE(auth_user_id, user_id))
  WHERE status IN ('pending_request','pending_invite','active','suspended')
    AND COALESCE(auth_user_id, user_id) IS NOT NULL;

-- Learners can see and withdraw their own enrollment rows
DROP POLICY IF EXISTS "Learners insert own join request" ON public.school_learners;
DROP POLICY IF EXISTS "Learners update own pending request" ON public.school_learners;

-- ============ 2. PLATFORM CREATOR CAPABILITY (admin-only) ============
CREATE TABLE IF NOT EXISTS public.platform_capabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  capability text NOT NULL,
  granted_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, capability)
);
GRANT SELECT ON public.platform_capabilities TO authenticated;
GRANT ALL ON public.platform_capabilities TO service_role;
ALTER TABLE public.platform_capabilities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own capabilities" ON public.platform_capabilities;
CREATE POLICY "Users read own capabilities" ON public.platform_capabilities
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'::app_role));
DROP POLICY IF EXISTS "Only admins manage capabilities" ON public.platform_capabilities;
CREATE POLICY "Only admins manage capabilities" ON public.platform_capabilities
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));

DROP TRIGGER IF EXISTS platform_capabilities_touch ON public.platform_capabilities;
CREATE TRIGGER platform_capabilities_touch BEFORE UPDATE ON public.platform_capabilities
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ 3. LEARNER / UPLOAD HELPERS ============
CREATE OR REPLACE FUNCTION public.is_learner_account(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT COALESCE((SELECT account_type = 'learner' FROM public.profiles WHERE id = _user_id), false)
      OR EXISTS (
        SELECT 1 FROM public.school_learners l
        WHERE COALESCE(l.auth_user_id, l.user_id) = _user_id
          AND l.status IN ('active','suspended')
      );
$$;
REVOKE EXECUTE ON FUNCTION public.is_learner_account(uuid) FROM anon;

CREATE OR REPLACE FUNCTION public.can_upload_content(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT _user_id IS NOT NULL
    AND (
      public.has_role(_user_id, 'admin'::app_role)
      OR EXISTS (
        SELECT 1 FROM public.platform_capabilities c
        WHERE c.user_id = _user_id AND c.capability = 'creator'
      )
      OR NOT public.is_learner_account(_user_id)
    );
$$;
REVOKE EXECUTE ON FUNCTION public.can_upload_content(uuid) FROM anon;

-- Backend enforcement: learners cannot create resources or videos.
DROP POLICY IF EXISTS "Learners cannot upload resources" ON public.resources;
CREATE POLICY "Learners cannot upload resources" ON public.resources
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.can_upload_content(auth.uid()));

DROP POLICY IF EXISTS "Learners cannot upload videos" ON public.videos;
CREATE POLICY "Learners cannot upload videos" ON public.videos
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.can_upload_content(auth.uid()));

DROP POLICY IF EXISTS "Learners cannot upload school resources" ON public.school_resources;
CREATE POLICY "Learners cannot upload school resources" ON public.school_resources
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.can_upload_content(auth.uid()));

-- ============ 4. JOIN REQUEST (LEARNER -> SCHOOL) ============
CREATE OR REPLACE FUNCTION public.can_request_to_join_school(_school_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT auth.uid() IS NOT NULL
    AND COALESCE((SELECT account_type = 'learner' FROM public.profiles WHERE id = auth.uid()), false)
    AND EXISTS (SELECT 1 FROM public.schools s
                WHERE s.id = _school_id AND s.status = 'approved' AND COALESCE(s.is_active,false))
    AND NOT EXISTS (SELECT 1 FROM public.school_members m
                    WHERE m.school_id = _school_id AND m.user_id = auth.uid()
                      AND m.status = 'active' AND m.role IN ('owner','administrator','teacher','staff'))
    AND NOT EXISTS (SELECT 1 FROM public.school_learners l
                    WHERE l.school_id = _school_id
                      AND COALESCE(l.auth_user_id, l.user_id) = auth.uid()
                      AND l.status IN ('pending_request','pending_invite','active','suspended'));
$$;

CREATE OR REPLACE FUNCTION public.request_to_join_school(
  _school_id uuid, _class_name text DEFAULT NULL, _note text DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_id uuid; v_name text;
BEGIN
  IF NOT public.can_request_to_join_school(_school_id) THEN
    RAISE EXCEPTION 'You are not eligible to request to join this school';
  END IF;

  SELECT nullif(trim(coalesce(first_name,'')||' '||coalesce(last_name,'')),'')
    INTO v_name FROM public.profiles WHERE id = auth.uid();

  INSERT INTO public.school_learners (
    school_id, user_id, auth_user_id, full_name, class_name, status,
    enrollment_type, requested_at, request_note
  ) VALUES (
    _school_id, auth.uid(), auth.uid(), coalesce(v_name,'Learner'),
    nullif(trim(_class_name),''), 'pending_request', 'request', now(), nullif(trim(_note),'')
  ) RETURNING id INTO v_id;

  INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
  SELECT m.user_id, 'school_join_request', v_id, 'school_learner',
         coalesce(v_name,'A learner') || ' requested to join your school'
  FROM public.school_members m
  WHERE m.school_id = _school_id AND m.status = 'active' AND m.role IN ('owner','administrator');

  RETURN v_id;
END; $$;

CREATE OR REPLACE FUNCTION public.school_join_requests(_school_id uuid)
RETURNS TABLE(enrollment_id uuid, user_id uuid, full_name text, email text, phone text,
              avatar_url text, class_name text, request_note text, requested_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT l.id, COALESCE(l.auth_user_id, l.user_id), l.full_name, p.email, p.whatsapp,
         p.avatar_url, l.class_name, l.request_note, l.requested_at
  FROM public.school_learners l
  LEFT JOIN public.profiles p ON p.id = COALESCE(l.auth_user_id, l.user_id)
  WHERE l.school_id = _school_id
    AND l.status = 'pending_request'
    AND (public.can_manage_school(_school_id) OR public.has_role(auth.uid(),'admin'::app_role))
  ORDER BY l.requested_at DESC NULLS LAST;
$$;

CREATE OR REPLACE FUNCTION public.respond_to_join_request(
  _enrollment_id uuid, _approve boolean, _class_id uuid DEFAULT NULL,
  _class_name text DEFAULT NULL, _level text DEFAULT NULL,
  _stream text DEFAULT NULL, _reason text DEFAULT NULL
) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r public.school_learners%ROWTYPE; v_code text; v_school text;
BEGIN
  SELECT * INTO r FROM public.school_learners WHERE id = _enrollment_id;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF NOT (public.can_manage_school(r.school_id) OR public.has_role(auth.uid(),'admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized to manage this school';
  END IF;
  IF r.status <> 'pending_request' THEN RAISE EXCEPTION 'This request is no longer pending'; END IF;

  SELECT school_code, name INTO v_code, v_school FROM public.schools WHERE id = r.school_id;

  IF NOT _approve THEN
    UPDATE public.school_learners
       SET status = 'rejected', rejection_reason = nullif(trim(_reason),''),
           approved_by = auth.uid(), updated_at = now()
     WHERE id = _enrollment_id;

    INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
    SELECT COALESCE(r.auth_user_id, r.user_id), 'school_join_response', r.school_id, 'school',
           v_school || ' declined your request to join';
    RETURN 'rejected';
  END IF;

  UPDATE public.school_learners
     SET status = 'active',
         class_id = COALESCE(_class_id, class_id),
         class_name = COALESCE(nullif(trim(_class_name),''), class_name),
         level = COALESCE(nullif(trim(_level),''), level),
         stream = COALESCE(nullif(trim(_stream),''), stream),
         learner_uid = COALESCE(learner_uid, public.generate_learner_uid(COALESCE(v_code,'SCH'))),
         secret_code = COALESCE(secret_code, public.generate_secret_code()),
         approved_by = auth.uid(), approved_at = now(), ended_at = NULL, updated_at = now()
   WHERE id = _enrollment_id;

  INSERT INTO public.school_members (user_id, school_id, role, status)
  VALUES (COALESCE(r.auth_user_id, r.user_id), r.school_id, 'learner', 'active')
  ON CONFLICT (user_id, school_id, role) DO UPDATE SET status = 'active', updated_at = now();

  INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
  SELECT COALESCE(r.auth_user_id, r.user_id), 'school_join_response', r.school_id, 'school',
         v_school || ' approved your enrollment';

  RETURN 'approved';
END; $$;

-- ============ 5. SCHOOL INVITES LEARNER (reuses organization_invitations) ============
CREATE OR REPLACE FUNCTION public.search_soma_learners(_school_id uuid, _q text)
RETURNS TABLE(user_id uuid, first_name text, last_name text, email text, phone text,
              avatar_url text, account_type text, already_enrolled boolean, learner_uid text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT p.id, p.first_name, p.last_name, p.email, p.whatsapp, p.avatar_url, p.account_type,
         EXISTS (SELECT 1 FROM public.school_learners l
                 WHERE COALESCE(l.auth_user_id, l.user_id) = p.id AND l.school_id = _school_id
                   AND l.status IN ('pending_request','pending_invite','active','suspended')),
         (SELECT l2.learner_uid FROM public.school_learners l2
           WHERE COALESCE(l2.auth_user_id, l2.user_id) = p.id AND l2.school_id = _school_id
           ORDER BY l2.created_at DESC LIMIT 1)
  FROM public.profiles p
  WHERE (public.can_manage_school(_school_id) OR public.has_role(auth.uid(),'admin'::app_role))
    AND length(coalesce(_q,'')) >= 2
    AND (
      p.email ILIKE '%'||_q||'%'
      OR p.whatsapp ILIKE '%'||_q||'%'
      OR (coalesce(p.first_name,'')||' '||coalesce(p.last_name,'')) ILIKE '%'||_q||'%'
      OR EXISTS (SELECT 1 FROM public.school_learners l3
                 WHERE COALESCE(l3.auth_user_id, l3.user_id) = p.id AND l3.learner_uid ILIKE '%'||_q||'%')
    )
  ORDER BY p.first_name NULLS LAST
  LIMIT 20;
$$;

CREATE OR REPLACE FUNCTION public.invite_learner_to_school(
  _school_id uuid, _user_id uuid DEFAULT NULL, _email text DEFAULT NULL, _phone text DEFAULT NULL,
  _first_name text DEFAULT NULL, _last_name text DEFAULT NULL,
  _class_id uuid DEFAULT NULL, _class_name text DEFAULT NULL,
  _level text DEFAULT NULL, _stream text DEFAULT NULL
) RETURNS TABLE(invitation_id uuid, token text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_email text := nullif(lower(trim(_email)),''); v_id uuid; v_token text;
BEGIN
  IF NOT (public.can_manage_school(_school_id) OR public.has_role(auth.uid(),'admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized to invite learners for this school';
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
END; $$;

-- ============ 6. ACCEPT/REJECT INVITATION (teacher + learner aware) ============
CREATE OR REPLACE FUNCTION public.respond_to_invitation(_token text, _accept boolean)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  inv public.organization_invitations%ROWTYPE;
  v_uid uuid := auth.uid();
  v_user_email text; v_target uuid; v_code text; v_name text;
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
    UPDATE public.school_teacher_employments
       SET status='active',
           role_title = coalesce(inv.metadata->>'role_title', role_title),
           department = coalesce(inv.metadata->>'department', department),
           invitation_id = inv.id, ended_at = NULL, updated_at = now()
     WHERE user_id = v_uid AND school_id = inv.org_id
       AND status IN ('pending_invite','pending','suspended','active');

    IF NOT FOUND THEN
      INSERT INTO public.school_teacher_employments (
        school_id, user_id, status, role_title, department, subjects, started_at, invited_by, invitation_id
      ) VALUES (
        inv.org_id, v_uid, 'active', inv.metadata->>'role_title', inv.metadata->>'department',
        ARRAY(SELECT jsonb_array_elements_text(coalesce(inv.metadata->'subjects','[]'::jsonb))),
        now(), inv.invited_by, inv.id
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
END; $$;

-- ============ 7. LEARNER SELF-SERVICE VIEWS / STATUS ============
CREATE OR REPLACE FUNCTION public.my_school_enrollments()
RETURNS TABLE(enrollment_id uuid, school_id uuid, school_name text, school_slug text,
              school_logo_url text, status text, learner_uid text, class_name text,
              level text, stream text, requested_at timestamptz, approved_at timestamptz,
              ended_at timestamptz, rejection_reason text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT l.id, s.id, s.name, s.slug, s.logo_url, l.status, l.learner_uid, l.class_name,
         l.level, l.stream, l.requested_at, l.approved_at, l.ended_at, l.rejection_reason
  FROM public.school_learners l
  JOIN public.schools s ON s.id = l.school_id
  WHERE COALESCE(l.auth_user_id, l.user_id) = auth.uid()
  ORDER BY (l.status = 'active') DESC, l.created_at DESC;
$$;

CREATE OR REPLACE FUNCTION public.set_learner_enrollment_status(_enrollment_id uuid, _status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_school uuid; v_user uuid; v_self boolean;
BEGIN
  SELECT school_id, COALESCE(auth_user_id, user_id) INTO v_school, v_user
  FROM public.school_learners WHERE id = _enrollment_id;
  IF v_school IS NULL THEN RAISE EXCEPTION 'Enrollment not found'; END IF;

  v_self := (v_user = auth.uid());
  IF NOT (v_self OR public.can_manage_school(v_school) OR public.has_role(auth.uid(),'admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF v_self AND _status NOT IN ('left') THEN
    RAISE EXCEPTION 'Learners can only leave a school';
  END IF;
  IF _status NOT IN ('active','suspended','graduated','ended','left') THEN
    RAISE EXCEPTION 'Invalid status %', _status;
  END IF;

  -- Only this school relationship changes; the SOMA account is never touched.
  UPDATE public.school_learners
     SET status = _status,
         ended_at = CASE WHEN _status IN ('ended','left','graduated') THEN now() ELSE NULL END,
         updated_at = now()
   WHERE id = _enrollment_id;

  UPDATE public.school_members
     SET status = CASE WHEN _status = 'active' THEN 'active'
                       WHEN _status = 'suspended' THEN 'suspended'
                       ELSE 'removed' END,
         updated_at = now()
   WHERE user_id = v_user AND school_id = v_school AND role = 'learner';
END; $$;

REVOKE EXECUTE ON FUNCTION public.request_to_join_school(uuid, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.respond_to_join_request(uuid, boolean, uuid, text, text, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.invite_learner_to_school(uuid, uuid, text, text, text, text, uuid, text, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.search_soma_learners(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.my_school_enrollments() FROM anon;
REVOKE EXECUTE ON FUNCTION public.set_learner_enrollment_status(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.school_join_requests(uuid) FROM anon;
