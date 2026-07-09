
-- Extend school_administration for full leadership card details
ALTER TABLE public.school_administration
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'leadership',
  ADD COLUMN IF NOT EXISTS qualifications TEXT,
  ADD COLUMN IF NOT EXISTS years_experience TEXT,
  ADD COLUMN IF NOT EXISTS department TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS office_location TEXT,
  ADD COLUMN IF NOT EXISTS office_hours TEXT;

-- Extra school-level fields for Administration page
ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS head_teacher_message TEXT,
  ADD COLUMN IF NOT EXISTS head_teacher_photo_url TEXT,
  ADD COLUMN IF NOT EXISTS postal_address TEXT,
  ADD COLUMN IF NOT EXISTS office_hours TEXT,
  ADD COLUMN IF NOT EXISTS admin_intro TEXT;

-- Departments
CREATE TABLE IF NOT EXISTS public.school_departments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  head_name TEXT,
  email TEXT,
  phone TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.school_departments TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_departments TO authenticated;
GRANT ALL ON public.school_departments TO service_role;
ALTER TABLE public.school_departments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view school departments" ON public.school_departments FOR SELECT USING (true);
CREATE POLICY "Owners can manage school departments" ON public.school_departments FOR ALL
  USING (school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid()))
  WITH CHECK (school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid()));

-- Core values
CREATE TABLE IF NOT EXISTS public.school_core_values (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.school_core_values TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_core_values TO authenticated;
GRANT ALL ON public.school_core_values TO service_role;
ALTER TABLE public.school_core_values ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view school core values" ON public.school_core_values FOR SELECT USING (true);
CREATE POLICY "Owners can manage school core values" ON public.school_core_values FOR ALL
  USING (school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid()))
  WITH CHECK (school_id IN (SELECT id FROM public.schools WHERE owner_id = auth.uid()));
