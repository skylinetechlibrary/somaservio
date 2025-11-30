-- Add foreign key constraints for teacher profiles
ALTER TABLE public.live_sessions
DROP CONSTRAINT IF EXISTS live_sessions_teacher_id_fkey,
ADD CONSTRAINT live_sessions_teacher_id_fkey 
  FOREIGN KEY (teacher_id) 
  REFERENCES public.profiles(id) 
  ON DELETE CASCADE;

ALTER TABLE public.scheduled_sessions
DROP CONSTRAINT IF EXISTS scheduled_sessions_teacher_id_fkey,
ADD CONSTRAINT scheduled_sessions_teacher_id_fkey 
  FOREIGN KEY (teacher_id) 
  REFERENCES public.profiles(id) 
  ON DELETE CASCADE;

-- Create function to increment viewer count
CREATE OR REPLACE FUNCTION public.increment_viewer_count(session_id UUID)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.live_sessions
  SET viewer_count = viewer_count + 1
  WHERE id = session_id;
$$;