-- Add youtube_video_id column to live_sessions
ALTER TABLE public.live_sessions 
ADD COLUMN IF NOT EXISTS youtube_video_id TEXT,
ADD COLUMN IF NOT EXISTS streaming_platform TEXT DEFAULT 'agora';

-- Create live_attendance table for tracking student attendance
CREATE TABLE IF NOT EXISTS public.live_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  left_at TIMESTAMP WITH TIME ZONE,
  total_minutes INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(session_id, user_id)
);

-- Create live_hands table for raise hand feature
CREATE TABLE IF NOT EXISTS public.live_hands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  raised_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  status TEXT DEFAULT 'raised' CHECK (status IN ('raised', 'answered', 'dismissed')),
  answered_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create live_questions table for Q&A
CREATE TABLE IF NOT EXISTS public.live_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'answered', 'pinned', 'dismissed')),
  is_pinned BOOLEAN DEFAULT false,
  answered_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create live_polls table for polls and quizzes
CREATE TABLE IF NOT EXISTS public.live_polls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  poll_type TEXT DEFAULT 'yes_no' CHECK (poll_type IN ('yes_no', 'multiple_choice')),
  options JSONB DEFAULT '[]'::jsonb,
  is_active BOOLEAN DEFAULT true,
  ended_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create live_poll_responses table
CREATE TABLE IF NOT EXISTS public.live_poll_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id UUID NOT NULL REFERENCES public.live_polls(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  response TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(poll_id, user_id)
);

-- Create live_reactions table
CREATE TABLE IF NOT EXISTS public.live_reactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reaction TEXT NOT NULL CHECK (reaction IN ('like', 'love', 'clap', 'fire', 'question')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create live_blocked_users table for moderation
CREATE TABLE IF NOT EXISTS public.live_blocked_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_feature TEXT NOT NULL CHECK (blocked_feature IN ('all', 'hand', 'reactions', 'questions')),
  blocked_by UUID NOT NULL REFERENCES auth.users(id),
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(session_id, user_id, blocked_feature)
);

-- Enable RLS on all tables
ALTER TABLE public.live_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_hands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_poll_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_blocked_users ENABLE ROW LEVEL SECURITY;

-- RLS Policies for live_attendance
CREATE POLICY "Users can view attendance for sessions they participate in"
  ON public.live_attendance FOR SELECT
  USING (
    user_id = auth.uid() OR 
    EXISTS (SELECT 1 FROM public.live_sessions WHERE id = session_id AND teacher_id = auth.uid())
  );

CREATE POLICY "Users can insert their own attendance"
  ON public.live_attendance FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own attendance"
  ON public.live_attendance FOR UPDATE
  USING (user_id = auth.uid());

-- RLS Policies for live_hands
CREATE POLICY "Anyone can view hands in active sessions"
  ON public.live_hands FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.live_sessions WHERE id = session_id AND is_active = true));

CREATE POLICY "Authenticated users can raise hand"
  ON public.live_hands FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());

CREATE POLICY "Teachers can update hand status"
  ON public.live_hands FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.live_sessions WHERE id = session_id AND teacher_id = auth.uid())
    OR user_id = auth.uid()
  );

CREATE POLICY "Teachers can delete hands"
  ON public.live_hands FOR DELETE
  USING (EXISTS (SELECT 1 FROM public.live_sessions WHERE id = session_id AND teacher_id = auth.uid()));

-- RLS Policies for live_questions
CREATE POLICY "Anyone can view questions in active sessions"
  ON public.live_questions FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.live_sessions WHERE id = session_id AND is_active = true));

CREATE POLICY "Authenticated users can ask questions"
  ON public.live_questions FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());

CREATE POLICY "Teachers can update questions"
  ON public.live_questions FOR UPDATE
  USING (EXISTS (SELECT 1 FROM public.live_sessions WHERE id = session_id AND teacher_id = auth.uid()));

CREATE POLICY "Teachers can delete questions"
  ON public.live_questions FOR DELETE
  USING (EXISTS (SELECT 1 FROM public.live_sessions WHERE id = session_id AND teacher_id = auth.uid()));

-- RLS Policies for live_polls
CREATE POLICY "Anyone can view polls in active sessions"
  ON public.live_polls FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.live_sessions WHERE id = session_id));

CREATE POLICY "Teachers can create polls"
  ON public.live_polls FOR INSERT
  WITH CHECK (teacher_id = auth.uid());

CREATE POLICY "Teachers can update their polls"
  ON public.live_polls FOR UPDATE
  USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can delete their polls"
  ON public.live_polls FOR DELETE
  USING (teacher_id = auth.uid());

-- RLS Policies for live_poll_responses
CREATE POLICY "Anyone can view poll responses"
  ON public.live_poll_responses FOR SELECT
  USING (true);

CREATE POLICY "Users can submit poll responses"
  ON public.live_poll_responses FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- RLS Policies for live_reactions
CREATE POLICY "Anyone can view reactions"
  ON public.live_reactions FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can react"
  ON public.live_reactions FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());

-- RLS Policies for live_blocked_users
CREATE POLICY "Teachers can view blocked users"
  ON public.live_blocked_users FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.live_sessions WHERE id = session_id AND teacher_id = auth.uid()));

CREATE POLICY "Teachers can block users"
  ON public.live_blocked_users FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.live_sessions WHERE id = session_id AND teacher_id = auth.uid())
    AND blocked_by = auth.uid()
  );

CREATE POLICY "Teachers can unblock users"
  ON public.live_blocked_users FOR DELETE
  USING (EXISTS (SELECT 1 FROM public.live_sessions WHERE id = session_id AND teacher_id = auth.uid()));

-- Function to check if user is blocked
CREATE OR REPLACE FUNCTION public.is_user_blocked_in_session(
  _session_id UUID, 
  _user_id UUID, 
  _feature TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.live_blocked_users
    WHERE session_id = _session_id 
    AND user_id = _user_id 
    AND (blocked_feature = 'all' OR blocked_feature = _feature)
  );
$$;

-- Trigger to notify teacher on new hand raised
CREATE OR REPLACE FUNCTION public.notify_teacher_on_hand_raised()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  teacher_user_id UUID;
  student_name TEXT;
BEGIN
  SELECT teacher_id INTO teacher_user_id FROM public.live_sessions WHERE id = NEW.session_id;
  
  SELECT CONCAT(first_name, ' ', last_name) INTO student_name
  FROM public.profiles WHERE id = NEW.user_id;
  
  INSERT INTO public.notifications (user_id, type, message, related_id, related_type)
  VALUES (
    teacher_user_id,
    'hand_raised',
    student_name || ' raised their hand',
    NEW.session_id,
    'live_session'
  );
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_notify_hand_raised
AFTER INSERT ON public.live_hands
FOR EACH ROW EXECUTE FUNCTION public.notify_teacher_on_hand_raised();

-- Trigger to notify teacher on new question
CREATE OR REPLACE FUNCTION public.notify_teacher_on_question()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  teacher_user_id UUID;
  student_name TEXT;
BEGIN
  SELECT teacher_id INTO teacher_user_id FROM public.live_sessions WHERE id = NEW.session_id;
  
  SELECT CONCAT(first_name, ' ', last_name) INTO student_name
  FROM public.profiles WHERE id = NEW.user_id;
  
  INSERT INTO public.notifications (user_id, type, message, related_id, related_type)
  VALUES (
    teacher_user_id,
    'question_asked',
    student_name || ' asked a question: ' || LEFT(NEW.question, 50),
    NEW.session_id,
    'live_session'
  );
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_notify_question
AFTER INSERT ON public.live_questions
FOR EACH ROW EXECUTE FUNCTION public.notify_teacher_on_question();

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_live_attendance_session ON public.live_attendance(session_id);
CREATE INDEX IF NOT EXISTS idx_live_attendance_user ON public.live_attendance(user_id);
CREATE INDEX IF NOT EXISTS idx_live_hands_session ON public.live_hands(session_id);
CREATE INDEX IF NOT EXISTS idx_live_hands_status ON public.live_hands(status);
CREATE INDEX IF NOT EXISTS idx_live_questions_session ON public.live_questions(session_id);
CREATE INDEX IF NOT EXISTS idx_live_questions_status ON public.live_questions(status);
CREATE INDEX IF NOT EXISTS idx_live_polls_session ON public.live_polls(session_id);
CREATE INDEX IF NOT EXISTS idx_live_poll_responses_poll ON public.live_poll_responses(poll_id);
CREATE INDEX IF NOT EXISTS idx_live_reactions_session ON public.live_reactions(session_id);
CREATE INDEX IF NOT EXISTS idx_live_blocked_session ON public.live_blocked_users(session_id);