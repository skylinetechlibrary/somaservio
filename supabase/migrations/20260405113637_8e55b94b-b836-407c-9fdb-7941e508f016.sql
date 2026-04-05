
-- School quizzes/exams table
CREATE TABLE public.school_quizzes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES auth.users(id),
  title TEXT NOT NULL,
  description TEXT,
  subject TEXT,
  class_id UUID REFERENCES public.school_classes(id),
  class_name TEXT,
  quiz_type TEXT NOT NULL DEFAULT 'quiz' CHECK (quiz_type IN ('quiz', 'exam')),
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  time_limit_minutes INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT false,
  is_public BOOLEAN DEFAULT false,
  total_marks INTEGER DEFAULT 0,
  attempt_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Quiz attempts/results
CREATE TABLE public.school_quiz_attempts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  quiz_id UUID NOT NULL REFERENCES public.school_quizzes(id) ON DELETE CASCADE,
  learner_id UUID NOT NULL REFERENCES public.school_learners(id) ON DELETE CASCADE,
  answers JSONB NOT NULL DEFAULT '[]'::jsonb,
  score INTEGER DEFAULT 0,
  total_marks INTEGER DEFAULT 0,
  percentage NUMERIC(5,2) DEFAULT 0,
  started_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ,
  time_spent_seconds INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Add unique constraint to prevent duplicate attempts (optional, can allow retakes)
CREATE UNIQUE INDEX unique_quiz_attempt ON public.school_quiz_attempts(quiz_id, learner_id);

-- Enable RLS
ALTER TABLE public.school_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_quiz_attempts ENABLE ROW LEVEL SECURITY;

-- RLS for school_quizzes
CREATE POLICY "School owners can manage quizzes" ON public.school_quizzes
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.schools WHERE id = school_id AND owner_id = auth.uid())
  );

CREATE POLICY "Active quizzes visible to school learners" ON public.school_quizzes
  FOR SELECT USING (
    is_active = true AND EXISTS (
      SELECT 1 FROM public.school_learners 
      WHERE school_id = school_quizzes.school_id AND auth_user_id = auth.uid() AND status = 'active'
    )
  );

CREATE POLICY "Public quizzes visible to all" ON public.school_quizzes
  FOR SELECT USING (is_active = true AND is_public = true);

-- RLS for school_quiz_attempts
CREATE POLICY "Learners can manage own attempts" ON public.school_quiz_attempts
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.school_learners WHERE id = learner_id AND auth_user_id = auth.uid())
  );

CREATE POLICY "School owners can view attempts" ON public.school_quiz_attempts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.school_quizzes q 
      JOIN public.schools s ON s.id = q.school_id 
      WHERE q.id = quiz_id AND s.owner_id = auth.uid()
    )
  );

-- Create storage bucket for school resources
INSERT INTO storage.buckets (id, name, public) VALUES ('school-resources', 'school-resources', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for school-resources bucket
CREATE POLICY "School owners can upload resources" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'school-resources' AND auth.role() = 'authenticated');

CREATE POLICY "Anyone can view school resources" ON storage.objects
  FOR SELECT USING (bucket_id = 'school-resources');

CREATE POLICY "Owners can delete school resources" ON storage.objects
  FOR DELETE USING (bucket_id = 'school-resources' AND auth.uid()::text = (storage.foldername(name))[1]);
