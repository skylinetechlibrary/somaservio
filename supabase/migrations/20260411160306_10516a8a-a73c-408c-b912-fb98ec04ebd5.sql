
-- School Administrators (view-only role)
CREATE TABLE public.school_administrators (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  role_title TEXT NOT NULL DEFAULT 'Administrator',
  email TEXT,
  phone TEXT,
  photo_url TEXT,
  can_view_activity BOOLEAN NOT NULL DEFAULT true,
  can_view_reports BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.school_administrators ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view school administrators"
  ON public.school_administrators FOR SELECT USING (true);

CREATE POLICY "School owners can manage administrators"
  ON public.school_administrators FOR INSERT
  WITH CHECK (school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid()));

CREATE POLICY "School owners can update administrators"
  ON public.school_administrators FOR UPDATE
  USING (school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid()));

CREATE POLICY "School owners can delete administrators"
  ON public.school_administrators FOR DELETE
  USING (school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid()));

-- Activity Logs (privacy-respecting)
CREATE TABLE public.school_activity_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  user_type TEXT NOT NULL DEFAULT 'teacher' CHECK (user_type IN ('teacher', 'learner', 'staff')),
  activity_type TEXT NOT NULL CHECK (activity_type IN ('upload_resource', 'download_resource', 'upload_video', 'comment', 'live_session', 'view_resource', 'quiz_attempt')),
  description TEXT,
  resource_id UUID,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_school_activity_school ON public.school_activity_logs(school_id, created_at DESC);
CREATE INDEX idx_school_activity_user ON public.school_activity_logs(user_id, created_at DESC);

ALTER TABLE public.school_activity_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "School owners can view activity logs"
  ON public.school_activity_logs FOR SELECT
  USING (school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid()));

CREATE POLICY "School admins can view activity logs"
  ON public.school_activity_logs FOR SELECT
  USING (school_id IN (SELECT school_id FROM public.school_administrators WHERE user_id = auth.uid() AND can_view_activity = true AND is_active = true));

CREATE POLICY "System can insert activity logs"
  ON public.school_activity_logs FOR INSERT
  WITH CHECK (true);

-- Member Restrictions (Discipline)
CREATE TABLE public.school_member_restrictions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  user_type TEXT NOT NULL DEFAULT 'teacher' CHECK (user_type IN ('teacher', 'learner')),
  restriction_type TEXT NOT NULL CHECK (restriction_type IN ('block_upload', 'block_live', 'block_comment', 'block_download', 'block_video', 'full_suspension')),
  reason TEXT,
  restricted_by UUID NOT NULL,
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_restrictions_school ON public.school_member_restrictions(school_id, user_id);

ALTER TABLE public.school_member_restrictions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "School owners can manage restrictions"
  ON public.school_member_restrictions FOR ALL
  USING (school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid()));

CREATE POLICY "Users can view own restrictions"
  ON public.school_member_restrictions FOR SELECT
  USING (user_id = auth.uid());

-- Admin Reports (report to platform)
CREATE TABLE public.school_admin_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  reported_user_id UUID NOT NULL,
  reported_by UUID NOT NULL,
  reason TEXT NOT NULL,
  evidence TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'actioned', 'dismissed')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.school_admin_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "School owners can manage reports"
  ON public.school_admin_reports FOR ALL
  USING (school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid()));

CREATE POLICY "Platform admins can view all reports"
  ON public.school_admin_reports FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Platform admins can update reports"
  ON public.school_admin_reports FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));
