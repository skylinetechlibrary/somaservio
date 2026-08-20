
-- Identify "school administrator" accounts (dedicated school-management accounts)
CREATE OR REPLACE FUNCTION public.is_school_admin_account(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _user_id IS NOT NULL AND (
    EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = _user_id AND ur.role = 'school_admin'::app_role)
    OR EXISTS (SELECT 1 FROM public.schools s WHERE s.owner_id = _user_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.school_admin_owns_school(_user_id uuid, _school_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.schools s WHERE s.id = _school_id AND s.owner_id = _user_id);
$$;

-- 1. Block cross-school memberships / employments / enrollments for school admins
CREATE OR REPLACE FUNCTION public.enforce_school_admin_isolation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid;
BEGIN
  v_uid := COALESCE(
    CASE WHEN TG_TABLE_NAME = 'school_learners' THEN COALESCE(NEW.auth_user_id, NEW.user_id) ELSE NEW.user_id END,
    NULL);
  IF v_uid IS NULL THEN RETURN NEW; END IF;

  IF public.is_school_admin_account(v_uid)
     AND NOT public.school_admin_owns_school(v_uid, NEW.school_id) THEN
    RAISE EXCEPTION 'This account is a school administrator of another school and cannot join or be invited by another school';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_school_admin_isolation_members ON public.school_members;
CREATE TRIGGER trg_school_admin_isolation_members
BEFORE INSERT OR UPDATE OF user_id, school_id ON public.school_members
FOR EACH ROW EXECUTE FUNCTION public.enforce_school_admin_isolation();

DROP TRIGGER IF EXISTS trg_school_admin_isolation_employments ON public.school_teacher_employments;
CREATE TRIGGER trg_school_admin_isolation_employments
BEFORE INSERT OR UPDATE OF user_id, school_id ON public.school_teacher_employments
FOR EACH ROW EXECUTE FUNCTION public.enforce_school_admin_isolation();

DROP TRIGGER IF EXISTS trg_school_admin_isolation_teachers ON public.school_teachers;
CREATE TRIGGER trg_school_admin_isolation_teachers
BEFORE INSERT OR UPDATE OF user_id, school_id ON public.school_teachers
FOR EACH ROW EXECUTE FUNCTION public.enforce_school_admin_isolation();

DROP TRIGGER IF EXISTS trg_school_admin_isolation_learners ON public.school_learners;
CREATE TRIGGER trg_school_admin_isolation_learners
BEFORE INSERT OR UPDATE OF user_id, auth_user_id, school_id ON public.school_learners
FOR EACH ROW EXECUTE FUNCTION public.enforce_school_admin_isolation();

-- 2. Reject invitations addressed to another school's administrator
CREATE OR REPLACE FUNCTION public.enforce_no_invites_to_school_admins()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_target uuid;
BEGIN
  v_target := nullif(NEW.metadata->>'target_user_id','')::uuid;
  IF v_target IS NULL AND NEW.email IS NOT NULL THEN
    SELECT u.id INTO v_target FROM auth.users u WHERE lower(u.email) = lower(NEW.email) LIMIT 1;
    IF v_target IS NULL THEN
      SELECT p.id INTO v_target FROM public.profiles p WHERE lower(p.email) = lower(NEW.email) LIMIT 1;
    END IF;
  END IF;

  IF v_target IS NOT NULL
     AND public.is_school_admin_account(v_target)
     AND NOT public.school_admin_owns_school(v_target, NEW.org_id) THEN
    RAISE EXCEPTION 'This account is already a school administrator and cannot be invited by another school';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_no_invites_to_school_admins ON public.organization_invitations;
CREATE TRIGGER trg_no_invites_to_school_admins
BEFORE INSERT ON public.organization_invitations
FOR EACH ROW EXECUTE FUNCTION public.enforce_no_invites_to_school_admins();

-- 3. School admins can never be creators / learners at profile level
CREATE OR REPLACE FUNCTION public.protect_profile_account_type()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.account_type IS DISTINCT FROM OLD.account_type
     AND coalesce(current_setting('app.invite_apply', true), '') <> 'on'
     AND auth.uid() IS NOT NULL
     AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    NEW.account_type := OLD.account_type;
  END IF;

  -- Dedicated school-management accounts stay school owners.
  IF public.is_school_admin_account(NEW.id)
     AND COALESCE(NEW.account_type,'') IN ('creator','learner','teacher','other') THEN
    NEW.account_type := 'school_owner';
  END IF;
  RETURN NEW;
END;
$$;

-- 4. No independent-creator capability for school admins
CREATE OR REPLACE FUNCTION public.enforce_no_creator_for_school_admins()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.capability = 'creator' AND public.is_school_admin_account(NEW.user_id) THEN
    RAISE EXCEPTION 'School administrator accounts cannot become independent creators';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_no_creator_for_school_admins ON public.platform_capabilities;
CREATE TRIGGER trg_no_creator_for_school_admins
BEFORE INSERT OR UPDATE ON public.platform_capabilities
FOR EACH ROW EXECUTE FUNCTION public.enforce_no_creator_for_school_admins();

-- Register School flow: claiming the school-admin role also locks the profile type
CREATE OR REPLACE FUNCTION public.claim_school_admin_role()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  INSERT INTO public.user_roles (user_id, role)
  VALUES (auth.uid(), 'school_admin'::app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  PERFORM set_config('app.invite_apply', 'on', true);
  UPDATE public.profiles SET account_type = 'school_owner', updated_at = now()
   WHERE id = auth.uid() AND COALESCE(account_type,'') <> 'school_owner';
  PERFORM set_config('app.invite_apply', 'off', true);
  RETURN true;
END;
$$;

-- 5. Fix the existing account (keeps the account, its school and all content)
DO $$
DECLARE v_uid uuid;
BEGIN
  SELECT id INTO v_uid FROM public.profiles WHERE lower(email) = 'ilovelovable2026@gmail.com';
  IF v_uid IS NULL THEN RETURN; END IF;

  DELETE FROM public.platform_capabilities WHERE user_id = v_uid AND capability = 'creator';

  DELETE FROM public.school_members m
   WHERE m.user_id = v_uid
     AND NOT EXISTS (SELECT 1 FROM public.schools s WHERE s.id = m.school_id AND s.owner_id = v_uid);
  DELETE FROM public.school_teachers t
   WHERE t.user_id = v_uid
     AND NOT EXISTS (SELECT 1 FROM public.schools s WHERE s.id = t.school_id AND s.owner_id = v_uid);
  UPDATE public.school_teacher_employments e
     SET status = 'ended'
   WHERE e.user_id = v_uid
     AND e.status IN ('pending_invite','pending','active','suspended')
     AND NOT EXISTS (SELECT 1 FROM public.schools s WHERE s.id = e.school_id AND s.owner_id = v_uid);

  PERFORM set_config('app.invite_apply', 'on', true);
  UPDATE public.profiles SET account_type = 'school_owner', updated_at = now() WHERE id = v_uid;
  PERFORM set_config('app.invite_apply', 'off', true);
END $$;
