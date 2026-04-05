
-- Add school_code to schools table for learner login
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS school_code TEXT UNIQUE;

-- Generate school codes for existing schools
UPDATE public.schools SET school_code = UPPER(LEFT(REPLACE(slug, '-', ''), 6) || LPAD(FLOOR(RANDOM() * 1000)::TEXT, 3, '0')) WHERE school_code IS NULL;

-- Create school_classes table
CREATE TABLE public.school_classes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  level TEXT,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create school_learners table
CREATE TABLE public.school_learners (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  learner_uid TEXT NOT NULL UNIQUE,
  secret_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  class_id UUID REFERENCES public.school_classes(id) ON DELETE SET NULL,
  class_name TEXT,
  gender TEXT,
  parent_contact TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'graduated')),
  enrollment_type TEXT NOT NULL DEFAULT 'internal' CHECK (enrollment_type IN ('internal', 'application')),
  application_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create school_teachers table
CREATE TABLE public.school_teachers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  subjects TEXT[] DEFAULT '{}',
  class_ids UUID[] DEFAULT '{}',
  class_names TEXT[] DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.school_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_learners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_teachers ENABLE ROW LEVEL SECURITY;

-- RLS for school_classes
CREATE POLICY "School owners can manage classes" ON public.school_classes
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.schools WHERE id = school_id AND owner_id = auth.uid())
  );

CREATE POLICY "Anyone can view classes" ON public.school_classes
  FOR SELECT USING (true);

-- RLS for school_learners
CREATE POLICY "School owners can manage learners" ON public.school_learners
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.schools WHERE id = school_id AND owner_id = auth.uid())
  );

CREATE POLICY "Learners can view own record" ON public.school_learners
  FOR SELECT USING (user_id = auth.uid());

-- RLS for school_teachers
CREATE POLICY "School owners can manage teachers" ON public.school_teachers
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.schools WHERE id = school_id AND owner_id = auth.uid())
  );

CREATE POLICY "Teachers can view own record" ON public.school_teachers
  FOR SELECT USING (user_id = auth.uid());

-- Function to generate unique learner ID
CREATE OR REPLACE FUNCTION public.generate_learner_uid(school_code_param TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_uid TEXT;
  counter INTEGER := 1;
BEGIN
  LOOP
    new_uid := school_code_param || '-' || LPAD(counter::TEXT, 4, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.school_learners WHERE learner_uid = new_uid);
    counter := counter + 1;
  END LOOP;
  RETURN new_uid;
END;
$$;

-- Function to generate secure secret code
CREATE OR REPLACE FUNCTION public.generate_secret_code()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_code TEXT;
  chars TEXT := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  i INTEGER;
BEGIN
  LOOP
    new_code := '';
    FOR i IN 1..8 LOOP
      new_code := new_code || SUBSTR(chars, FLOOR(RANDOM() * LENGTH(chars) + 1)::INTEGER, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.school_learners WHERE secret_code = new_code);
  END LOOP;
  RETURN new_code;
END;
$$;

-- Updated_at triggers
CREATE TRIGGER update_school_learners_updated_at
  BEFORE UPDATE ON public.school_learners
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_school_teachers_updated_at
  BEFORE UPDATE ON public.school_teachers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
