ALTER TABLE public.school_media ADD COLUMN IF NOT EXISTS view_count integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.increment_school_media_stat(_media_id uuid, _stat text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF _stat = 'share' THEN
    UPDATE public.school_media SET share_count = COALESCE(share_count,0) + 1 WHERE id = _media_id;
  ELSIF _stat = 'download' THEN
    UPDATE public.school_media SET download_count = COALESCE(download_count,0) + 1 WHERE id = _media_id;
  ELSIF _stat = 'view' THEN
    UPDATE public.school_media SET view_count = COALESCE(view_count,0) + 1 WHERE id = _media_id;
  END IF;
END;
$function$;

CREATE TABLE IF NOT EXISTS public.school_member_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  member_type text NOT NULL DEFAULT 'teacher',
  message text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  admin_response text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.school_member_appeals TO authenticated;
GRANT ALL ON public.school_member_appeals TO service_role;

ALTER TABLE public.school_member_appeals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can create their own appeal"
  ON public.school_member_appeals FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members can view their own appeals"
  ON public.school_member_appeals FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.can_manage_school(school_id));

CREATE POLICY "School admins can update appeals"
  ON public.school_member_appeals FOR UPDATE TO authenticated
  USING (public.can_manage_school(school_id))
  WITH CHECK (public.can_manage_school(school_id));

CREATE TRIGGER school_member_appeals_updated_at
  BEFORE UPDATE ON public.school_member_appeals
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_school_member_appeals_school ON public.school_member_appeals(school_id, status);