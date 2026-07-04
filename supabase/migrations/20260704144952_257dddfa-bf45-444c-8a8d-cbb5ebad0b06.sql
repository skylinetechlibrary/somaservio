
-- 1. Extend school_academics
ALTER TABLE public.school_academics
  ADD COLUMN IF NOT EXISTS levels_offered TEXT,
  ADD COLUMN IF NOT EXISTS promotion_rate TEXT,
  ADD COLUMN IF NOT EXISTS academic_calendar_url TEXT,
  ADD COLUMN IF NOT EXISTS academic_calendar_link TEXT,
  ADD COLUMN IF NOT EXISTS learning_approach_summary TEXT,
  ADD COLUMN IF NOT EXISTS office_hours TEXT,
  ADD COLUMN IF NOT EXISTS office_days TEXT,
  ADD COLUMN IF NOT EXISTS google_maps_link TEXT;

-- Helper: check if user owns school
CREATE OR REPLACE FUNCTION public.is_school_owner(_school_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.schools WHERE id = _school_id AND owner_id = _user_id);
$$;

-- 2. school_subjects
CREATE TABLE IF NOT EXISTS public.school_subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  icon TEXT,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.school_subjects TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_subjects TO authenticated;
GRANT ALL ON public.school_subjects TO service_role;
ALTER TABLE public.school_subjects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view school subjects" ON public.school_subjects FOR SELECT USING (true);
CREATE POLICY "Owners manage school subjects" ON public.school_subjects FOR ALL
  USING (public.is_school_owner(school_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.is_school_owner(school_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role));

-- 3. school_uneb_results
CREATE TABLE IF NOT EXISTS public.school_uneb_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  level TEXT NOT NULL,
  year INT NOT NULL,
  candidates INT NOT NULL DEFAULT 0,
  div1 INT NOT NULL DEFAULT 0,
  div2 INT NOT NULL DEFAULT 0,
  div3 INT NOT NULL DEFAULT 0,
  div4 INT NOT NULL DEFAULT 0,
  div_u INT NOT NULL DEFAULT 0,
  pass_rate NUMERIC(5,2),
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.school_uneb_results TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_uneb_results TO authenticated;
GRANT ALL ON public.school_uneb_results TO service_role;
ALTER TABLE public.school_uneb_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view uneb results" ON public.school_uneb_results FOR SELECT USING (true);
CREATE POLICY "Owners manage uneb results" ON public.school_uneb_results FOR ALL
  USING (public.is_school_owner(school_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.is_school_owner(school_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role));

-- 4. school_admission_requirements
CREATE TABLE IF NOT EXISTS public.school_admission_requirements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_required BOOLEAN NOT NULL DEFAULT true,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.school_admission_requirements TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_admission_requirements TO authenticated;
GRANT ALL ON public.school_admission_requirements TO service_role;
ALTER TABLE public.school_admission_requirements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view admission requirements" ON public.school_admission_requirements FOR SELECT USING (true);
CREATE POLICY "Owners manage admission requirements" ON public.school_admission_requirements FOR ALL
  USING (public.is_school_owner(school_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.is_school_owner(school_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role));

-- 5. school_facilities
CREATE TABLE IF NOT EXISTS public.school_facilities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  icon TEXT,
  description TEXT,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.school_facilities TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_facilities TO authenticated;
GRANT ALL ON public.school_facilities TO service_role;
ALTER TABLE public.school_facilities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view facilities" ON public.school_facilities FOR SELECT USING (true);
CREATE POLICY "Owners manage facilities" ON public.school_facilities FOR ALL
  USING (public.is_school_owner(school_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.is_school_owner(school_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role));

-- 6. school_downloads
CREATE TABLE IF NOT EXISTS public.school_downloads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT,
  file_url TEXT NOT NULL,
  file_name TEXT,
  file_size INT,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.school_downloads TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_downloads TO authenticated;
GRANT ALL ON public.school_downloads TO service_role;
ALTER TABLE public.school_downloads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view downloads" ON public.school_downloads FOR SELECT USING (true);
CREATE POLICY "Owners manage downloads" ON public.school_downloads FOR ALL
  USING (public.is_school_owner(school_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.is_school_owner(school_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role));

-- 7. school_academic_calendar
CREATE TABLE IF NOT EXISTS public.school_academic_calendar (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL,
  term_name TEXT NOT NULL,
  start_date DATE,
  end_date DATE,
  is_current BOOLEAN NOT NULL DEFAULT false,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.school_academic_calendar TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_academic_calendar TO authenticated;
GRANT ALL ON public.school_academic_calendar TO service_role;
ALTER TABLE public.school_academic_calendar ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view academic calendar" ON public.school_academic_calendar FOR SELECT USING (true);
CREATE POLICY "Owners manage academic calendar" ON public.school_academic_calendar FOR ALL
  USING (public.is_school_owner(school_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.is_school_owner(school_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role));

-- 8. school_learning_approaches
CREATE TABLE IF NOT EXISTS public.school_learning_approaches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  icon TEXT,
  title TEXT NOT NULL,
  description TEXT,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.school_learning_approaches TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_learning_approaches TO authenticated;
GRANT ALL ON public.school_learning_approaches TO service_role;
ALTER TABLE public.school_learning_approaches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view learning approaches" ON public.school_learning_approaches FOR SELECT USING (true);
CREATE POLICY "Owners manage learning approaches" ON public.school_learning_approaches FOR ALL
  USING (public.is_school_owner(school_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.is_school_owner(school_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role));

-- updated_at triggers
CREATE TRIGGER trg_school_subjects_updated BEFORE UPDATE ON public.school_subjects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_school_uneb_updated BEFORE UPDATE ON public.school_uneb_results FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_school_adm_req_updated BEFORE UPDATE ON public.school_admission_requirements FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_school_fac_updated BEFORE UPDATE ON public.school_facilities FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_school_dl_updated BEFORE UPDATE ON public.school_downloads FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_school_calendar_updated BEFORE UPDATE ON public.school_academic_calendar FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_school_learn_updated BEFORE UPDATE ON public.school_learning_approaches FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
