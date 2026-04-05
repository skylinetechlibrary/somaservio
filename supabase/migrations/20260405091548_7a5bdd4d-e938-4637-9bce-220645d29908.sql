
-- Add auth_user_id to school_learners to link with Supabase Auth
ALTER TABLE public.school_learners ADD COLUMN IF NOT EXISTS auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- Add school_id to live_sessions for per-school live classes
ALTER TABLE public.live_sessions ADD COLUMN IF NOT EXISTS school_id UUID REFERENCES public.schools(id) ON DELETE SET NULL;
ALTER TABLE public.live_sessions ADD COLUMN IF NOT EXISTS class_id UUID REFERENCES public.school_classes(id) ON DELETE SET NULL;
ALTER TABLE public.live_sessions ADD COLUMN IF NOT EXISTS restricted_to_school BOOLEAN DEFAULT false;

-- Create school_resources table for school-managed resources
CREATE TABLE IF NOT EXISTS public.school_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  subject TEXT,
  class_id UUID REFERENCES public.school_classes(id) ON DELETE SET NULL,
  class_name TEXT,
  resource_type TEXT NOT NULL DEFAULT 'notes',
  file_path TEXT,
  file_size BIGINT,
  content TEXT,
  is_free BOOLEAN DEFAULT true,
  is_public BOOLEAN DEFAULT false,
  price NUMERIC DEFAULT 0,
  download_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.school_resources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "School owners manage resources" ON public.school_resources
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.schools WHERE id = school_id AND owner_id = auth.uid())
    OR teacher_id = auth.uid()
  );

CREATE POLICY "Learners view school resources" ON public.school_resources
  FOR SELECT USING (
    is_public = true
    OR EXISTS (
      SELECT 1 FROM public.school_learners 
      WHERE school_id = school_resources.school_id 
      AND auth_user_id = auth.uid() 
      AND status = 'active'
    )
  );

-- RLS for school_learners: allow learners to read their own record
CREATE POLICY "Learners read own record" ON public.school_learners
  FOR SELECT USING (auth_user_id = auth.uid());
