CREATE TABLE public.job_application_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.job_applications(id) ON DELETE CASCADE,
  viewer_id uuid NOT NULL,
  first_viewed_at timestamptz NOT NULL DEFAULT now(),
  last_viewed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id, viewer_id)
);
GRANT SELECT ON public.job_application_views TO authenticated;
GRANT ALL ON public.job_application_views TO service_role;
ALTER TABLE public.job_application_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Viewers see their own view records" ON public.job_application_views
  FOR SELECT TO authenticated USING (viewer_id = auth.uid());

CREATE OR REPLACE FUNCTION public.job_viewer_display_name(_uid uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(
    (SELECT s.name FROM public.schools s WHERE s.owner_id = _uid AND s.name IS NOT NULL ORDER BY s.created_at LIMIT 1),
    (SELECT NULLIF(trim(p.school_or_workplace), '') FROM public.profiles p WHERE p.id = _uid),
    (SELECT NULLIF(trim(concat_ws(' ', p.first_name, p.last_name)), '') FROM public.profiles p WHERE p.id = _uid),
    'An employer')
$$;

CREATE OR REPLACE FUNCTION public.mark_job_application_viewed(_application_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _app record; _inserted boolean;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT a.id, a.user_id, j.job_title, j.user_id AS poster INTO _app
  FROM public.job_applications a JOIN public.jobs j ON j.id = a.job_id WHERE a.id = _application_id;
  IF NOT FOUND OR _app.poster <> _uid OR _app.user_id = _uid THEN RETURN; END IF;
  INSERT INTO public.job_application_views (application_id, viewer_id) VALUES (_application_id, _uid)
  ON CONFLICT (application_id, viewer_id) DO UPDATE SET last_viewed_at = now()
  RETURNING (xmax = 0) INTO _inserted;
  IF _inserted THEN
    INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
    VALUES (_app.user_id, 'application_viewed', _application_id, 'job_application',
      public.job_viewer_display_name(_uid) || ' has viewed your application for "' || _app.job_title || '"');
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.mark_job_application_viewed(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_job_application_viewed(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.job_viewer_display_name(uuid) FROM PUBLIC, anon;

CREATE POLICY "Applicants can update their own applications" ON public.job_applications
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.guard_job_application_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _title text; _name text;
BEGIN
  NEW.id := OLD.id; NEW.job_id := OLD.job_id; NEW.user_id := OLD.user_id; NEW.applied_at := OLD.applied_at;
  IF _uid IS NOT NULL AND _uid = OLD.user_id THEN
    NEW.status := OLD.status; NEW.recruiter_notes := OLD.recruiter_notes; NEW.employer_reply := OLD.employer_reply;
    IF (NEW.full_name, NEW.email, NEW.phone, NEW.location, NEW.years_experience, NEW.skills, NEW.expected_salary, NEW.cover_letter, NEW.cv_url, NEW.cover_letter_url)
       IS DISTINCT FROM (OLD.full_name, OLD.email, OLD.phone, OLD.location, OLD.years_experience, OLD.skills, OLD.expected_salary, OLD.cover_letter, OLD.cv_url, OLD.cover_letter_url) THEN
      NEW.updated_at := now();
      SELECT job_title INTO _title FROM public.jobs WHERE id = OLD.job_id;
      _name := COALESCE(NULLIF(trim(NEW.full_name), ''), 'An applicant');
      INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
      SELECT v.viewer_id, 'application_updated', OLD.id, 'job_application',
        _name || ' updated their application for "' || COALESCE(_title, 'your job') || '"'
      FROM public.job_application_views v WHERE v.application_id = OLD.id AND v.viewer_id <> OLD.user_id;
    END IF;
  ELSIF _uid IS NOT NULL THEN
    NEW.full_name := OLD.full_name; NEW.email := OLD.email; NEW.phone := OLD.phone; NEW.location := OLD.location;
    NEW.years_experience := OLD.years_experience; NEW.skills := OLD.skills; NEW.expected_salary := OLD.expected_salary;
    NEW.cover_letter := OLD.cover_letter; NEW.cv_url := OLD.cv_url; NEW.cover_letter_url := OLD.cover_letter_url;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_job_application_update ON public.job_applications;
CREATE TRIGGER guard_job_application_update BEFORE UPDATE ON public.job_applications
  FOR EACH ROW EXECUTE FUNCTION public.guard_job_application_update();