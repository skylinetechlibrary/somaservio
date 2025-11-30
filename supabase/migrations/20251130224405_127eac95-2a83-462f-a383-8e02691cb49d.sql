-- Create live_sessions table for tracking active live classes
CREATE TABLE IF NOT EXISTS public.live_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  class_level TEXT NOT NULL,
  subject TEXT NOT NULL,
  title TEXT NOT NULL,
  room_name TEXT NOT NULL UNIQUE,
  viewer_count INTEGER DEFAULT 0,
  started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ended_at TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create scheduled_sessions table for scheduling future classes
CREATE TABLE IF NOT EXISTS public.scheduled_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  class_level TEXT NOT NULL,
  subject TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  scheduled_for TIMESTAMP WITH TIME ZONE NOT NULL,
  duration_minutes INTEGER DEFAULT 60,
  room_name TEXT,
  is_started BOOLEAN DEFAULT false,
  is_cancelled BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduled_sessions ENABLE ROW LEVEL SECURITY;

-- Policies for live_sessions
CREATE POLICY "Anyone can view active live sessions"
  ON public.live_sessions FOR SELECT
  USING (is_active = true);

CREATE POLICY "Teachers can create live sessions"
  ON public.live_sessions FOR INSERT
  WITH CHECK (auth.uid() = teacher_id);

CREATE POLICY "Teachers can update their own live sessions"
  ON public.live_sessions FOR UPDATE
  USING (auth.uid() = teacher_id);

CREATE POLICY "Teachers can delete their own live sessions"
  ON public.live_sessions FOR DELETE
  USING (auth.uid() = teacher_id);

-- Policies for scheduled_sessions
CREATE POLICY "Anyone can view scheduled sessions"
  ON public.scheduled_sessions FOR SELECT
  USING (is_cancelled = false);

CREATE POLICY "Teachers can create scheduled sessions"
  ON public.scheduled_sessions FOR INSERT
  WITH CHECK (auth.uid() = teacher_id);

CREATE POLICY "Teachers can update their own scheduled sessions"
  ON public.scheduled_sessions FOR UPDATE
  USING (auth.uid() = teacher_id);

CREATE POLICY "Teachers can delete their own scheduled sessions"
  ON public.scheduled_sessions FOR DELETE
  USING (auth.uid() = teacher_id);

-- Enable realtime for live sessions
ALTER PUBLICATION supabase_realtime ADD TABLE public.live_sessions;

-- Create indexes for performance
CREATE INDEX idx_live_sessions_active ON public.live_sessions(is_active) WHERE is_active = true;
CREATE INDEX idx_live_sessions_teacher ON public.live_sessions(teacher_id);
CREATE INDEX idx_scheduled_sessions_upcoming ON public.scheduled_sessions(scheduled_for) WHERE is_cancelled = false AND is_started = false;
CREATE INDEX idx_scheduled_sessions_teacher ON public.scheduled_sessions(teacher_id);