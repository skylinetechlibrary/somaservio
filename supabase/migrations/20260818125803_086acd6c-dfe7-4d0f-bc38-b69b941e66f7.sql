
-- =========================================================
-- 1. COUNTRIES
-- =========================================================
CREATE TABLE IF NOT EXISTS public.countries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  flag_emoji text,
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.countries TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.countries TO authenticated;
GRANT ALL ON public.countries TO service_role;
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "countries_read_all" ON public.countries FOR SELECT USING (true);
CREATE POLICY "countries_admin_write" ON public.countries FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- =========================================================
-- 2. EDUCATION LEVELS (catalogue; keeps existing text keys)
-- =========================================================
CREATE TABLE IF NOT EXISTS public.education_levels (
  id text PRIMARY KEY,
  name text NOT NULL,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.education_levels TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.education_levels TO authenticated;
GRANT ALL ON public.education_levels TO service_role;
ALTER TABLE public.education_levels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "education_levels_read_all" ON public.education_levels FOR SELECT USING (true);
CREATE POLICY "education_levels_admin_write" ON public.education_levels FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

INSERT INTO public.education_levels (id, name, display_order) VALUES
  ('early_years','Early Years / Nursery',1),
  ('primary','Primary',2),
  ('secondary','Secondary',3),
  ('university','University / Tertiary',4)
ON CONFLICT (id) DO NOTHING;

-- =========================================================
-- 3. CURRICULA
-- =========================================================
CREATE TABLE IF NOT EXISTS public.curricula (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id, code)
);
GRANT SELECT ON public.curricula TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.curricula TO authenticated;
GRANT ALL ON public.curricula TO service_role;
ALTER TABLE public.curricula ENABLE ROW LEVEL SECURITY;
CREATE POLICY "curricula_read_all" ON public.curricula FOR SELECT USING (true);
CREATE POLICY "curricula_admin_write" ON public.curricula FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- curriculum <-> education level availability
CREATE TABLE IF NOT EXISTS public.curriculum_education_levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  curriculum_id uuid NOT NULL REFERENCES public.curricula(id) ON DELETE CASCADE,
  education_level text NOT NULL REFERENCES public.education_levels(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (curriculum_id, education_level)
);
GRANT SELECT ON public.curriculum_education_levels TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.curriculum_education_levels TO authenticated;
GRANT ALL ON public.curriculum_education_levels TO service_role;
ALTER TABLE public.curriculum_education_levels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cel_read_all" ON public.curriculum_education_levels FOR SELECT USING (true);
CREATE POLICY "cel_admin_write" ON public.curriculum_education_levels FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- default curriculum per country + education level
CREATE TABLE IF NOT EXISTS public.curriculum_defaults (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  education_level text NOT NULL REFERENCES public.education_levels(id) ON DELETE CASCADE,
  curriculum_id uuid NOT NULL REFERENCES public.curricula(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id, education_level)
);
GRANT SELECT ON public.curriculum_defaults TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.curriculum_defaults TO authenticated;
GRANT ALL ON public.curriculum_defaults TO service_role;
ALTER TABLE public.curriculum_defaults ENABLE ROW LEVEL SECURITY;
CREATE POLICY "curriculum_defaults_read_all" ON public.curriculum_defaults FOR SELECT USING (true);
CREATE POLICY "curriculum_defaults_admin_write" ON public.curriculum_defaults FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- =========================================================
-- 4. CURRICULUM CLASSES & SUBJECTS
-- =========================================================
CREATE TABLE IF NOT EXISTS public.curriculum_classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  curriculum_id uuid NOT NULL REFERENCES public.curricula(id) ON DELETE CASCADE,
  education_level text NOT NULL REFERENCES public.education_levels(id),
  code text NOT NULL,
  name text NOT NULL,
  legacy_class_level text,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (curriculum_id, code)
);
CREATE INDEX IF NOT EXISTS idx_curriculum_classes_curriculum ON public.curriculum_classes(curriculum_id);
CREATE INDEX IF NOT EXISTS idx_curriculum_classes_legacy ON public.curriculum_classes(legacy_class_level);
GRANT SELECT ON public.curriculum_classes TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.curriculum_classes TO authenticated;
GRANT ALL ON public.curriculum_classes TO service_role;
ALTER TABLE public.curriculum_classes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "curriculum_classes_read_all" ON public.curriculum_classes FOR SELECT USING (true);
CREATE POLICY "curriculum_classes_admin_write" ON public.curriculum_classes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE IF NOT EXISTS public.curriculum_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  curriculum_id uuid NOT NULL REFERENCES public.curricula(id) ON DELETE CASCADE,
  curriculum_class_id uuid NOT NULL REFERENCES public.curriculum_classes(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text,
  syllabus_subject_id uuid REFERENCES public.syllabus_subjects(id) ON DELETE SET NULL,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (curriculum_class_id, name)
);
CREATE INDEX IF NOT EXISTS idx_curriculum_subjects_class ON public.curriculum_subjects(curriculum_class_id);
GRANT SELECT ON public.curriculum_subjects TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.curriculum_subjects TO authenticated;
GRANT ALL ON public.curriculum_subjects TO service_role;
ALTER TABLE public.curriculum_subjects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "curriculum_subjects_read_all" ON public.curriculum_subjects FOR SELECT USING (true);
CREATE POLICY "curriculum_subjects_admin_write" ON public.curriculum_subjects FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- =========================================================
-- 5. SEED UGANDA + UGANDA NATIONAL CURRICULUM (no duplicates)
-- =========================================================
INSERT INTO public.countries (code, name, flag_emoji, display_order)
VALUES ('UG','Uganda','🇺🇬',1)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.curricula (country_id, code, name, description, display_order)
SELECT c.id, 'UNC', 'Uganda National Curriculum', 'National curriculum of Uganda (NCDC)', 1
FROM public.countries c WHERE c.code='UG'
ON CONFLICT (country_id, code) DO NOTHING;

INSERT INTO public.curriculum_education_levels (curriculum_id, education_level)
SELECT cur.id, lvl
FROM public.curricula cur
CROSS JOIN (VALUES ('early_years'),('primary'),('secondary')) AS t(lvl)
WHERE cur.code='UNC'
ON CONFLICT DO NOTHING;

INSERT INTO public.curriculum_defaults (country_id, education_level, curriculum_id)
SELECT cur.country_id, lvl, cur.id
FROM public.curricula cur
CROSS JOIN (VALUES ('early_years'),('primary'),('secondary')) AS t(lvl)
WHERE cur.code='UNC'
ON CONFLICT (country_id, education_level) DO NOTHING;

-- Classes from the existing class_level enum (identical names/keys preserved)
INSERT INTO public.curriculum_classes (curriculum_id, education_level, code, name, legacy_class_level, display_order)
SELECT cur.id, x.lvl, x.code, x.nm, x.code, x.ord
FROM public.curricula cur
CROSS JOIN (VALUES
  ('early_years','baby_class','Baby Class',1),
  ('early_years','middle_class','Middle Class',2),
  ('early_years','top_class','Top Class',3),
  ('primary','primary_one','Primary One',4),
  ('primary','primary_two','Primary Two',5),
  ('primary','primary_three','Primary Three',6),
  ('primary','primary_four','Primary Four',7),
  ('primary','primary_five','Primary Five',8),
  ('primary','primary_six','Primary Six',9),
  ('primary','primary_seven','Primary Seven',10),
  ('secondary','senior_one','Senior One',11),
  ('secondary','senior_two','Senior Two',12),
  ('secondary','senior_three','Senior Three',13),
  ('secondary','senior_four','Senior Four',14),
  ('secondary','senior_five','Senior Five',15),
  ('secondary','senior_six','Senior Six',16)
) AS x(lvl, code, nm, ord)
WHERE cur.code='UNC'
ON CONFLICT (curriculum_id, code) DO NOTHING;

-- Subjects mapped from existing syllabus_subjects (no duplication, keeps link)
INSERT INTO public.curriculum_subjects (curriculum_id, curriculum_class_id, name, syllabus_subject_id, display_order)
SELECT cc.curriculum_id, cc.id, ss.name, ss.id, COALESCE(ss.display_order,0)
FROM public.syllabus_subjects ss
JOIN public.curricula cur ON cur.code='UNC'
JOIN public.curriculum_classes cc ON cc.curriculum_id=cur.id AND cc.legacy_class_level = ss.class_level
ON CONFLICT (curriculum_class_id, name) DO NOTHING;

-- =========================================================
-- 6. SCHOOL <-> CURRICULA (max 3)
-- =========================================================
CREATE TABLE IF NOT EXISTS public.school_curricula (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  curriculum_id uuid NOT NULL REFERENCES public.curricula(id) ON DELETE CASCADE,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, curriculum_id)
);
CREATE INDEX IF NOT EXISTS idx_school_curricula_school ON public.school_curricula(school_id);
GRANT SELECT ON public.school_curricula TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.school_curricula TO authenticated;
GRANT ALL ON public.school_curricula TO service_role;
ALTER TABLE public.school_curricula ENABLE ROW LEVEL SECURITY;
CREATE POLICY "school_curricula_read_all" ON public.school_curricula FOR SELECT USING (true);
CREATE POLICY "school_curricula_manage" ON public.school_curricula FOR ALL TO authenticated
  USING (public.can_manage_school(school_id) OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.can_manage_school(school_id) OR public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.enforce_school_curriculum_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE cnt integer;
BEGIN
  SELECT count(*) INTO cnt FROM public.school_curricula WHERE school_id = NEW.school_id;
  IF TG_OP = 'INSERT' AND cnt >= 3 THEN
    RAISE EXCEPTION 'A school may select a maximum of 3 curricula';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_school_curriculum_limit ON public.school_curricula;
CREATE TRIGGER trg_school_curriculum_limit
  BEFORE INSERT ON public.school_curricula
  FOR EACH ROW EXECUTE FUNCTION public.enforce_school_curriculum_limit();

-- =========================================================
-- 7. EXTEND EXISTING TABLES (all nullable / backward compatible)
-- =========================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS country_id uuid REFERENCES public.countries(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS curriculum_id uuid REFERENCES public.curricula(id) ON DELETE SET NULL;

ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS country_id uuid REFERENCES public.countries(id) ON DELETE SET NULL;

ALTER TABLE public.school_classes
  ADD COLUMN IF NOT EXISTS curriculum_id uuid REFERENCES public.curricula(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS curriculum_class_id uuid REFERENCES public.curriculum_classes(id) ON DELETE SET NULL;

ALTER TABLE public.school_subjects
  ADD COLUMN IF NOT EXISTS curriculum_id uuid REFERENCES public.curricula(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS curriculum_subject_id uuid REFERENCES public.curriculum_subjects(id) ON DELETE SET NULL;

ALTER TABLE public.school_teacher_employments
  ADD COLUMN IF NOT EXISTS curriculum_ids uuid[] NOT NULL DEFAULT '{}';

ALTER TABLE public.school_learners
  ADD COLUMN IF NOT EXISTS curriculum_id uuid REFERENCES public.curricula(id) ON DELETE SET NULL;

ALTER TABLE public.resources
  ADD COLUMN IF NOT EXISTS country_id uuid REFERENCES public.countries(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS curriculum_id uuid REFERENCES public.curricula(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS curriculum_class_id uuid REFERENCES public.curriculum_classes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS curriculum_subject_id uuid REFERENCES public.curriculum_subjects(id) ON DELETE SET NULL;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS country_id uuid REFERENCES public.countries(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS curriculum_id uuid REFERENCES public.curricula(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS curriculum_class_id uuid REFERENCES public.curriculum_classes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS curriculum_subject_id uuid REFERENCES public.curriculum_subjects(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_resources_curriculum ON public.resources(curriculum_id);
CREATE INDEX IF NOT EXISTS idx_videos_curriculum ON public.videos(curriculum_id);

-- =========================================================
-- 8. BACKFILL EXISTING UGANDA DATA
-- =========================================================
-- Clear orphaned user references (accounts deleted) so FK revalidation passes
ALTER TABLE public.resources DISABLE TRIGGER USER;
ALTER TABLE public.videos DISABLE TRIGGER USER;
UPDATE public.resources SET owner_user_id = NULL
  WHERE owner_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = owner_user_id);
UPDATE public.resources SET uploader_id = NULL
  WHERE uploader_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = uploader_id);
UPDATE public.resources SET reviewed_by = NULL
  WHERE reviewed_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = reviewed_by);
UPDATE public.videos SET owner_user_id = NULL
  WHERE owner_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = owner_user_id);
UPDATE public.videos SET user_id = NULL
  WHERE user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = user_id);
UPDATE public.school_learners SET user_id = NULL
  WHERE user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = user_id);
UPDATE public.school_learners SET auth_user_id = NULL
  WHERE auth_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = auth_user_id);
UPDATE public.school_teacher_employments SET invited_by = NULL
  WHERE invited_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = invited_by);

UPDATE public.profiles p SET country_id = c.id
FROM public.countries c WHERE c.code='UG' AND p.country_id IS NULL;

UPDATE public.profiles p SET curriculum_id = cur.id
FROM public.curricula cur WHERE cur.code='UNC' AND p.curriculum_id IS NULL;

UPDATE public.schools s SET country_id = c.id
FROM public.countries c WHERE c.code='UG' AND s.country_id IS NULL;

INSERT INTO public.school_curricula (school_id, curriculum_id, is_primary)
SELECT s.id, cur.id, true
FROM public.schools s CROSS JOIN public.curricula cur
WHERE cur.code='UNC'
ON CONFLICT (school_id, curriculum_id) DO NOTHING;

UPDATE public.school_classes sc
SET curriculum_id = cc.curriculum_id, curriculum_class_id = cc.id
FROM public.curriculum_classes cc
JOIN public.curricula cur ON cur.id = cc.curriculum_id AND cur.code='UNC'
WHERE sc.curriculum_class_id IS NULL AND cc.legacy_class_level = sc.class_level;

UPDATE public.school_subjects ss
SET curriculum_id = cs.curriculum_id, curriculum_subject_id = cs.id
FROM public.curriculum_subjects cs
WHERE ss.curriculum_subject_id IS NULL AND cs.syllabus_subject_id = ss.syllabus_subject_id;

UPDATE public.resources r
SET country_id = (SELECT id FROM public.countries WHERE code='UG'),
    curriculum_id = cc.curriculum_id,
    curriculum_class_id = cc.id
FROM public.curriculum_classes cc
JOIN public.curricula cur ON cur.id = cc.curriculum_id AND cur.code='UNC'
WHERE r.curriculum_id IS NULL AND cc.legacy_class_level = r.class_level::text;

UPDATE public.resources r
SET country_id = (SELECT id FROM public.countries WHERE code='UG'),
    curriculum_id = (SELECT id FROM public.curricula WHERE code='UNC')
WHERE r.curriculum_id IS NULL;

UPDATE public.resources r
SET curriculum_subject_id = cs.id
FROM public.curriculum_subjects cs
WHERE r.curriculum_subject_id IS NULL
  AND r.curriculum_class_id IS NOT NULL
  AND cs.curriculum_class_id = r.curriculum_class_id
  AND lower(cs.name) = lower(r.subject);

UPDATE public.videos v
SET country_id = (SELECT id FROM public.countries WHERE code='UG'),
    curriculum_id = cc.curriculum_id,
    curriculum_class_id = cc.id
FROM public.curriculum_classes cc
JOIN public.curricula cur ON cur.id = cc.curriculum_id AND cur.code='UNC'
WHERE v.curriculum_id IS NULL AND cc.legacy_class_level = v.class;

UPDATE public.videos v
SET country_id = (SELECT id FROM public.countries WHERE code='UG'),
    curriculum_id = (SELECT id FROM public.curricula WHERE code='UNC')
WHERE v.curriculum_id IS NULL;

UPDATE public.videos v
SET curriculum_subject_id = cs.id
FROM public.curriculum_subjects cs
WHERE v.curriculum_subject_id IS NULL
  AND v.curriculum_class_id IS NOT NULL
  AND cs.curriculum_class_id = v.curriculum_class_id
  AND lower(cs.name) = lower(v.subject);

UPDATE public.school_learners sl
SET curriculum_id = (SELECT id FROM public.curricula WHERE code='UNC')
WHERE sl.curriculum_id IS NULL;

UPDATE public.school_teacher_employments ste
SET curriculum_ids = ARRAY[(SELECT id FROM public.curricula WHERE code='UNC')]
WHERE cardinality(ste.curriculum_ids) = 0;

ALTER TABLE public.resources ENABLE TRIGGER USER;
ALTER TABLE public.videos ENABLE TRIGGER USER;

-- =========================================================
-- 9. BACKEND AUTHORIZATION HELPERS
-- =========================================================
CREATE OR REPLACE FUNCTION public.school_has_curriculum(_school_id uuid, _curriculum_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.school_curricula
                 WHERE school_id = _school_id AND curriculum_id = _curriculum_id);
$$;

CREATE OR REPLACE FUNCTION public.curriculum_owns_class(_curriculum_id uuid, _class_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _class_id IS NULL OR EXISTS (
    SELECT 1 FROM public.curriculum_classes
    WHERE id = _class_id AND curriculum_id = _curriculum_id);
$$;

CREATE OR REPLACE FUNCTION public.curriculum_owns_subject(_curriculum_id uuid, _subject_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _subject_id IS NULL OR EXISTS (
    SELECT 1 FROM public.curriculum_subjects
    WHERE id = _subject_id AND curriculum_id = _curriculum_id);
$$;

-- Server-side validation of curriculum context on content writes
CREATE OR REPLACE FUNCTION public.validate_content_curriculum()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.curriculum_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT public.curriculum_owns_class(NEW.curriculum_id, NEW.curriculum_class_id) THEN
    RAISE EXCEPTION 'Selected class does not belong to the selected curriculum';
  END IF;

  IF NOT public.curriculum_owns_subject(NEW.curriculum_id, NEW.curriculum_subject_id) THEN
    RAISE EXCEPTION 'Selected subject does not belong to the selected curriculum';
  END IF;

  IF NEW.published_school_id IS NOT NULL
     AND NOT public.school_has_curriculum(NEW.published_school_id, NEW.curriculum_id) THEN
    RAISE EXCEPTION 'This school is not configured for the selected curriculum';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_resources_validate_curriculum ON public.resources;
CREATE TRIGGER trg_resources_validate_curriculum
  BEFORE INSERT OR UPDATE ON public.resources
  FOR EACH ROW EXECUTE FUNCTION public.validate_content_curriculum();

DROP TRIGGER IF EXISTS trg_videos_validate_curriculum ON public.videos;
CREATE TRIGGER trg_videos_validate_curriculum
  BEFORE INSERT OR UPDATE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.validate_content_curriculum();

-- Updated-at triggers
CREATE TRIGGER trg_countries_updated BEFORE UPDATE ON public.countries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_curricula_updated BEFORE UPDATE ON public.curricula
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_curriculum_classes_updated BEFORE UPDATE ON public.curriculum_classes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_curriculum_subjects_updated BEFORE UPDATE ON public.curriculum_subjects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_curriculum_defaults_updated BEFORE UPDATE ON public.curriculum_defaults
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
