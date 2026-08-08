-- Phase 2: teacher invitations, multi-school employment. Reuses
-- public.organization_invitations and public.school_teacher_employments.

-- Allow historical / terminal statuses used by Phase 2.
ALTER TABLE public.school_teacher_employments DROP CONSTRAINT IF EXISTS school_teacher_employments_status_check;
ALTER TABLE public.school_teacher_employments ADD CONSTRAINT school_teacher_employments_status_check
  CHECK (status IN ('pending_invite','pending','active','suspended','transferred','left','ended','retired','declined','rejected'));

-- History must be preserved: only one live relation per (school,teacher),
-- unlimited historical rows.
DROP INDEX IF EXISTS public.uq_ste_active;
CREATE UNIQUE INDEX uq_ste_active ON public.school_teacher_employments (school_id, user_id)
  WHERE status IN ('pending_invite','pending','active','suspended');

-- 1. Search existing SOMA users (school managers only) ----------------------
CREATE OR REPLACE FUNCTION public.search_soma_users(_school_id uuid, _q text)
RETURNS TABLE (
  user_id uuid,
  first_name text,
  last_name text,
  email text,
  phone text,
  avatar_url text,
  account_type text,
  already_employed boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.first_name, p.last_name, p.email, p.whatsapp, p.avatar_url, p.account_type,
         EXISTS (
           SELECT 1 FROM public.school_teacher_employments e
           WHERE e.user_id = p.id AND e.school_id = _school_id
             AND e.status IN ('pending_invite','pending','active','suspended')
         )
  FROM public.profiles p
  WHERE (public.can_manage_school(_school_id) OR public.has_role(auth.uid(), 'admin'::app_role))
    AND length(coalesce(_q,'')) >= 2
    AND (
      p.email ILIKE '%'||_q||'%'
      OR p.whatsapp ILIKE '%'||_q||'%'
      OR (coalesce(p.first_name,'')||' '||coalesce(p.last_name,'')) ILIKE '%'||_q||'%'
    )
  ORDER BY p.first_name NULLS LAST
  LIMIT 20;
$$;
REVOKE EXECUTE ON FUNCTION public.search_soma_users(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_soma_users(uuid, text) TO authenticated, service_role;

-- 2. Create invitation ------------------------------------------------------
CREATE OR REPLACE FUNCTION public.invite_teacher_to_school(
  _school_id uuid,
  _user_id uuid DEFAULT NULL,
  _email text DEFAULT NULL,
  _phone text DEFAULT NULL,
  _first_name text DEFAULT NULL,
  _last_name text DEFAULT NULL,
  _role_title text DEFAULT NULL,
  _department text DEFAULT NULL,
  _subjects text[] DEFAULT NULL
)
RETURNS TABLE (invitation_id uuid, token text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_email text := nullif(lower(trim(_email)), '');
  v_id uuid;
  v_token text;
BEGIN
  IF NOT (public.can_manage_school(_school_id) OR public.has_role(auth.uid(), 'admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized to invite teachers for this school';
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
$$;
REVOKE EXECUTE ON FUNCTION public.invite_teacher_to_school(uuid,uuid,text,text,text,text,text,text,text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.invite_teacher_to_school(uuid,uuid,text,text,text,text,text,text,text[]) TO authenticated, service_role;

-- 3. Read an invitation by its secure token ---------------------------------
CREATE OR REPLACE FUNCTION public.get_invitation_by_token(_token text)
RETURNS TABLE (
  invitation_id uuid,
  status text,
  expires_at timestamptz,
  email text,
  first_name text,
  last_name text,
  role text,
  role_title text,
  department text,
  subjects jsonb,
  school_id uuid,
  school_name text,
  school_logo_url text,
  school_district text,
  invited_by_name text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT i.id,
         CASE WHEN i.status = 'pending' AND i.expires_at < now() THEN 'expired' ELSE i.status END,
         i.expires_at, i.email, i.first_name, i.last_name, i.role,
         i.metadata->>'role_title', i.metadata->>'department', i.metadata->'subjects',
         s.id, s.name, s.logo_url, s.district,
         nullif(trim(coalesce(p.first_name,'')||' '||coalesce(p.last_name,'')), '')
  FROM public.organization_invitations i
  JOIN public.schools s ON s.id = i.org_id AND i.org_type = 'school'
  LEFT JOIN public.profiles p ON p.id = i.invited_by
  WHERE i.token = _token
  LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.get_invitation_by_token(text) TO anon, authenticated, service_role;

-- 4. Accept / reject --------------------------------------------------------
CREATE OR REPLACE FUNCTION public.respond_to_invitation(_token text, _accept boolean)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  inv public.organization_invitations%ROWTYPE;
  v_uid uuid := auth.uid();
  v_user_email text;
  v_target uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to respond to an invitation';
  END IF;

  SELECT * INTO inv FROM public.organization_invitations WHERE token = _token;
  IF inv.id IS NULL THEN RAISE EXCEPTION 'Invitation not found'; END IF;
  IF inv.status <> 'pending' THEN RAISE EXCEPTION 'This invitation is no longer pending'; END IF;
  IF inv.expires_at < now() THEN
    UPDATE public.organization_invitations SET status = 'expired', updated_at = now() WHERE id = inv.id;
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
       SET status = 'declined', accepted_by_user_id = v_uid, updated_at = now()
     WHERE id = inv.id;
    RETURN 'declined';
  END IF;

  -- Re-activate a live row if one exists, otherwise start a new employment
  -- period (previous ended rows are kept as history).
  UPDATE public.school_teacher_employments
     SET status = 'active',
         role_title = coalesce(inv.metadata->>'role_title', role_title),
         department = coalesce(inv.metadata->>'department', department),
         invitation_id = inv.id,
         ended_at = NULL,
         updated_at = now()
   WHERE user_id = v_uid AND school_id = inv.org_id
     AND status IN ('pending_invite','pending','suspended','active');

  IF NOT FOUND THEN
    INSERT INTO public.school_teacher_employments (
      school_id, user_id, status, role_title, department, subjects,
      started_at, invited_by, invitation_id
    ) VALUES (
      inv.org_id, v_uid, 'active', inv.metadata->>'role_title', inv.metadata->>'department',
      ARRAY(SELECT jsonb_array_elements_text(coalesce(inv.metadata->'subjects','[]'::jsonb))),
      now(), inv.invited_by, inv.id
    );
  END IF;

  INSERT INTO public.school_members (user_id, school_id, role, status)
  VALUES (v_uid, inv.org_id, 'teacher', 'active')
  ON CONFLICT (user_id, school_id, role) DO UPDATE SET status = 'active', updated_at = now();

  UPDATE public.organization_invitations
     SET status = 'accepted', accepted_by_user_id = v_uid, accepted_at = now(), updated_at = now()
   WHERE id = inv.id;

  IF inv.invited_by IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
    SELECT inv.invited_by, 'school_invitation_accepted', inv.org_id, 'school',
           coalesce(nullif(trim(coalesce(p.first_name,'')||' '||coalesce(p.last_name,'')),''), 'A teacher')
           || ' accepted your school invitation'
    FROM public.profiles p WHERE p.id = v_uid;
  END IF;

  RETURN 'accepted';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.respond_to_invitation(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_invitation(text, boolean) TO authenticated, service_role;

-- 5. My pending invitations (in-app channel) --------------------------------
CREATE OR REPLACE FUNCTION public.my_school_invitations()
RETURNS TABLE (
  invitation_id uuid,
  token text,
  role_title text,
  department text,
  subjects jsonb,
  expires_at timestamptz,
  school_id uuid,
  school_name text,
  school_logo_url text,
  school_district text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT i.id, i.token, i.metadata->>'role_title', i.metadata->>'department',
         i.metadata->'subjects', i.expires_at, s.id, s.name, s.logo_url, s.district
  FROM public.organization_invitations i
  JOIN public.schools s ON s.id = i.org_id AND i.org_type = 'school'
  WHERE i.status = 'pending'
    AND i.expires_at > now()
    AND auth.uid() IS NOT NULL
    AND (
      nullif(i.metadata->>'target_user_id','')::uuid = auth.uid()
      OR lower(i.email) = (SELECT lower(email::text) FROM auth.users WHERE id = auth.uid())
    )
  ORDER BY i.created_at DESC;
$$;
REVOKE EXECUTE ON FUNCTION public.my_school_invitations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_school_invitations() TO authenticated, service_role;

-- 6. My school employments (multi-school view) ------------------------------
CREATE OR REPLACE FUNCTION public.my_school_employments()
RETURNS TABLE (
  employment_id uuid,
  school_id uuid,
  school_name text,
  school_slug text,
  school_logo_url text,
  status text,
  role_title text,
  department text,
  subjects text[],
  started_at timestamptz,
  ended_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT e.id, s.id, s.name, s.slug, s.logo_url, e.status, e.role_title, e.department,
         e.subjects, e.started_at, e.ended_at
  FROM public.school_teacher_employments e
  JOIN public.schools s ON s.id = e.school_id
  WHERE e.user_id = auth.uid()
  ORDER BY (e.status = 'active') DESC, e.started_at DESC NULLS LAST;
$$;
REVOKE EXECUTE ON FUNCTION public.my_school_employments() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_school_employments() TO authenticated, service_role;

-- 7. School-side: end / suspend / reactivate an employment ------------------
CREATE OR REPLACE FUNCTION public.set_teacher_employment_status(_employment_id uuid, _status text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_school uuid;
  v_user uuid;
BEGIN
  SELECT school_id, user_id INTO v_school, v_user
  FROM public.school_teacher_employments WHERE id = _employment_id;
  IF v_school IS NULL THEN RAISE EXCEPTION 'Employment not found'; END IF;
  IF NOT (public.can_manage_school(v_school) OR public.has_role(auth.uid(), 'admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized to manage this school';
  END IF;
  IF _status NOT IN ('active','suspended','ended','left','retired') THEN
    RAISE EXCEPTION 'Invalid status %', _status;
  END IF;

  UPDATE public.school_teacher_employments
     SET status = _status,
         ended_at = CASE WHEN _status IN ('ended','left','retired') THEN now() ELSE NULL END,
         updated_at = now()
   WHERE id = _employment_id;

  -- Only this school's relationship changes; account and personal content untouched.
  UPDATE public.school_members
     SET status = CASE WHEN _status = 'active' THEN 'active'
                       WHEN _status = 'suspended' THEN 'suspended'
                       ELSE 'removed' END,
         updated_at = now()
   WHERE user_id = v_user AND school_id = v_school AND role = 'teacher';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.set_teacher_employment_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_teacher_employment_status(uuid, text) TO authenticated, service_role;