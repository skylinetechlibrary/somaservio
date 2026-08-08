
-- 1. SCHOOL MEMBERSHIP / OWNERSHIP RELATION -------------------------------
CREATE TABLE IF NOT EXISTS public.school_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner','administrator','teacher','staff')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','suspended','removed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, school_id, role)
);

CREATE INDEX IF NOT EXISTS school_members_user_idx ON public.school_members(user_id);
CREATE INDEX IF NOT EXISTS school_members_school_idx ON public.school_members(school_id);

GRANT SELECT ON public.school_members TO authenticated;
GRANT ALL ON public.school_members TO service_role;

ALTER TABLE public.school_members ENABLE ROW LEVEL SECURITY;

-- helper: relationship lookup (security definer -> no RLS recursion)
CREATE OR REPLACE FUNCTION public.school_member_role(_user_id uuid, _school_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.school_members
  WHERE user_id = _user_id AND school_id = _school_id AND status = 'active'
  ORDER BY CASE role WHEN 'owner' THEN 0 WHEN 'administrator' THEN 1 WHEN 'teacher' THEN 2 ELSE 3 END
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.is_school_member(_user_id uuid, _school_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.school_members
    WHERE user_id = _user_id AND school_id = _school_id AND status = 'active'
  )
$$;

CREATE OR REPLACE FUNCTION public.is_school_owner_member(_user_id uuid, _school_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.school_members
    WHERE user_id = _user_id AND school_id = _school_id
      AND role IN ('owner','administrator') AND status = 'active'
  )
$$;

REVOKE EXECUTE ON FUNCTION public.school_member_role(uuid,uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_school_member(uuid,uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_school_owner_member(uuid,uuid) FROM PUBLIC, anon;

CREATE POLICY "Users can view their own school memberships"
  ON public.school_members FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "School owners can view memberships of their school"
  ON public.school_members FOR SELECT TO authenticated
  USING (public.is_school_owner(school_id, auth.uid()) OR public.is_school_owner_member(auth.uid(), school_id));

CREATE POLICY "Admins can view all school memberships"
  ON public.school_members FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage school memberships"
  ON public.school_members FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER school_members_updated_at
  BEFORE UPDATE ON public.school_members
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. BACKFILL FROM EXISTING RELATIONSHIPS ---------------------------------
INSERT INTO public.school_members (user_id, school_id, role, status)
SELECT s.owner_id, s.id, 'owner',
       CASE WHEN s.status = 'approved' THEN 'active' ELSE 'pending' END
FROM public.schools s
WHERE s.owner_id IS NOT NULL
ON CONFLICT (user_id, school_id, role) DO NOTHING;

INSERT INTO public.school_members (user_id, school_id, role, status)
SELECT e.user_id, e.school_id, 'teacher',
       CASE WHEN e.status = 'active' THEN 'active' ELSE 'suspended' END
FROM public.school_teacher_employments e
WHERE e.user_id IS NOT NULL
ON CONFLICT (user_id, school_id, role) DO NOTHING;

INSERT INTO public.school_members (user_id, school_id, role, status)
SELECT a.school_id, a.school_id, 'administrator', 'active'
FROM public.school_administrators a
WHERE false;

INSERT INTO public.school_members (user_id, school_id, role, status)
SELECT a.user_id, a.school_id, 'administrator',
       CASE WHEN COALESCE(a.is_active, true) THEN 'active' ELSE 'suspended' END
FROM public.school_administrators a
WHERE a.user_id IS NOT NULL
ON CONFLICT (user_id, school_id, role) DO NOTHING;

-- 3. AUTOMATIC OWNER RELATIONSHIP ON SCHOOL SUBMISSION --------------------
CREATE OR REPLACE FUNCTION public.create_owner_membership_on_school_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.owner_id IS NOT NULL THEN
    INSERT INTO public.school_members (user_id, school_id, role, status)
    VALUES (NEW.owner_id, NEW.id, 'owner',
            CASE WHEN NEW.status = 'approved' THEN 'active' ELSE 'pending' END)
    ON CONFLICT (user_id, school_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_school_owner_membership ON public.schools;
CREATE TRIGGER trg_school_owner_membership
  AFTER INSERT ON public.schools
  FOR EACH ROW EXECUTE FUNCTION public.create_owner_membership_on_school_insert();

CREATE OR REPLACE FUNCTION public.sync_owner_membership_on_school_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    UPDATE public.school_members
       SET status = CASE
             WHEN NEW.status = 'approved' THEN 'active'
             WHEN NEW.status = 'rejected' THEN 'suspended'
             ELSE 'pending' END
     WHERE school_id = NEW.id AND role = 'owner';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_school_status_membership ON public.schools;
CREATE TRIGGER trg_school_status_membership
  AFTER UPDATE ON public.schools
  FOR EACH ROW EXECUTE FUNCTION public.sync_owner_membership_on_school_status();

-- 4. SCHOOL FIELDS: operating category kept apart from education level -----
ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS operating_category text;

UPDATE public.schools
   SET operating_category = boarding_type
 WHERE operating_category IS NULL AND boarding_type IS NOT NULL;

-- 5. ONLY school_admin / platform admin MAY CREATE SCHOOLS ----------------
-- Existing owners keep working: grant them the school_admin account type.
INSERT INTO public.user_roles (user_id, role)
SELECT DISTINCT s.owner_id, 'school_admin'::app_role
FROM public.schools s
WHERE s.owner_id IS NOT NULL
ON CONFLICT (user_id, role) DO NOTHING;

DROP POLICY IF EXISTS "Users can create schools" ON public.schools;
CREATE POLICY "School admin accounts can submit a school"
  ON public.schools FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = owner_id
    AND (
      public.has_role(auth.uid(), 'school_admin'::app_role)
      OR public.has_role(auth.uid(), 'admin'::app_role)
    )
  );

-- 6. PERSONAL VS SCHOOL CONTENT OWNERSHIP (read-only, derived) ------------
ALTER TABLE public.resources
  ADD COLUMN IF NOT EXISTS ownership_type text
  GENERATED ALWAYS AS (CASE WHEN published_school_id IS NOT NULL THEN 'school' ELSE 'personal' END) STORED;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS ownership_type text
  GENERATED ALWAYS AS (CASE WHEN COALESCE(school_id, published_school_id) IS NOT NULL THEN 'school' ELSE 'personal' END) STORED;
