
-- ============================================================================
-- Milestone 1: Teacher invitation, employment & content ownership foundation
-- ============================================================================

-- 1. organization_invitations --------------------------------------------
CREATE TABLE IF NOT EXISTS public.organization_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_type text NOT NULL DEFAULT 'school',
  org_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'teacher',
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  email text,
  phone text,
  first_name text,
  last_name text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','accepted','declined','cancelled','expired')),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  accepted_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_org_inv_org ON public.organization_invitations(org_type, org_id);
CREATE INDEX IF NOT EXISTS idx_org_inv_email ON public.organization_invitations(lower(email));
CREATE INDEX IF NOT EXISTS idx_org_inv_status ON public.organization_invitations(status);

GRANT SELECT, INSERT, UPDATE ON public.organization_invitations TO authenticated;
GRANT ALL ON public.organization_invitations TO service_role;

ALTER TABLE public.organization_invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "school_owner_manage_invites"
  ON public.organization_invitations FOR ALL TO authenticated
  USING (org_type = 'school' AND EXISTS (SELECT 1 FROM public.schools s WHERE s.id = org_id AND s.owner_id = auth.uid()))
  WITH CHECK (org_type = 'school' AND EXISTS (SELECT 1 FROM public.schools s WHERE s.id = org_id AND s.owner_id = auth.uid()));

CREATE POLICY "admin_manage_invites"
  ON public.organization_invitations FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "invitee_read_own"
  ON public.organization_invitations FOR SELECT TO authenticated
  USING (
    accepted_by_user_id = auth.uid()
    OR lower(email) = lower((SELECT email FROM auth.users WHERE id = auth.uid()))
  );

CREATE TRIGGER trg_org_inv_updated
  BEFORE UPDATE ON public.organization_invitations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- 2. school_teacher_employments ------------------------------------------
CREATE TABLE IF NOT EXISTS public.school_teacher_employments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending_invite'
    CHECK (status IN ('pending_invite','active','suspended','transferred','left','retired','declined')),
  role_title text,
  department text,
  subjects text[] DEFAULT '{}',
  qualification text,
  started_at timestamptz,
  ended_at timestamptz,
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  invitation_id uuid REFERENCES public.organization_invitations(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ste_active
  ON public.school_teacher_employments(school_id, user_id)
  WHERE status IN ('pending_invite','active','suspended');

CREATE INDEX IF NOT EXISTS idx_ste_user ON public.school_teacher_employments(user_id);
CREATE INDEX IF NOT EXISTS idx_ste_school ON public.school_teacher_employments(school_id);
CREATE INDEX IF NOT EXISTS idx_ste_status ON public.school_teacher_employments(status);

GRANT SELECT, INSERT, UPDATE ON public.school_teacher_employments TO authenticated;
GRANT SELECT ON public.school_teacher_employments TO anon;
GRANT ALL ON public.school_teacher_employments TO service_role;

ALTER TABLE public.school_teacher_employments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ste_public_read"
  ON public.school_teacher_employments FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "ste_school_owner_write"
  ON public.school_teacher_employments FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_id AND s.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_id AND s.owner_id = auth.uid()));

CREATE POLICY "ste_teacher_update_own"
  ON public.school_teacher_employments FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "ste_admin_all"
  ON public.school_teacher_employments FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_ste_updated
  BEFORE UPDATE ON public.school_teacher_employments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.prevent_employment_delete()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'Employment history is permanent. Update status instead of deleting.';
END; $$;

CREATE TRIGGER trg_ste_no_delete
  BEFORE DELETE ON public.school_teacher_employments
  FOR EACH ROW EXECUTE FUNCTION public.prevent_employment_delete();


-- 3. Helper --------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_school_teacher(_user_id uuid, _school_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.school_teacher_employments
    WHERE user_id = _user_id AND school_id = _school_id AND status = 'active'
  );
$$;


-- 4. Content ownership columns ------------------------------------------
ALTER TABLE public.resources
  ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS published_as text NOT NULL DEFAULT 'user'
    CHECK (published_as IN ('user','school','exam_board','provider')),
  ADD COLUMN IF NOT EXISTS published_school_id uuid REFERENCES public.schools(id) ON DELETE SET NULL;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS published_as text NOT NULL DEFAULT 'user'
    CHECK (published_as IN ('user','school','exam_board','provider')),
  ADD COLUMN IF NOT EXISTS published_school_id uuid REFERENCES public.schools(id) ON DELETE SET NULL;

ALTER TABLE public.school_media
  ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

UPDATE public.resources
   SET owner_user_id = COALESCE(owner_user_id, uploader_id, uploaded_by_user_id)
 WHERE owner_user_id IS NULL;

UPDATE public.videos
   SET owner_user_id = COALESCE(owner_user_id, user_id)
 WHERE owner_user_id IS NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='resources' AND column_name='school_id') THEN
    EXECUTE $q$ UPDATE public.resources
       SET published_school_id = COALESCE(published_school_id, school_id),
           published_as = CASE WHEN school_id IS NOT NULL THEN 'school' ELSE published_as END
     WHERE school_id IS NOT NULL $q$;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='videos' AND column_name='school_id') THEN
    EXECUTE $q$ UPDATE public.videos
       SET published_school_id = COALESCE(published_school_id, school_id),
           published_as = CASE WHEN school_id IS NOT NULL THEN 'school' ELSE published_as END
     WHERE school_id IS NOT NULL $q$;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_resources_owner ON public.resources(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_resources_pub_school ON public.resources(published_school_id);
CREATE INDEX IF NOT EXISTS idx_videos_owner ON public.videos(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_videos_pub_school ON public.videos(published_school_id);


-- 5. Backfill employment from legacy school_teachers --------------------
INSERT INTO public.school_teacher_employments (school_id, user_id, status, subjects, started_at)
SELECT st.school_id, st.user_id, 'active', COALESCE(st.subjects, '{}'), COALESCE(st.created_at, now())
FROM public.school_teachers st
WHERE st.user_id IS NOT NULL
ON CONFLICT DO NOTHING;
