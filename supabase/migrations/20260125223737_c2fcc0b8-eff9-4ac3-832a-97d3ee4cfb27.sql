-- End the live session for the user
UPDATE live_sessions 
SET is_active = false, ended_at = NOW()
WHERE id = '7e5d6eba-3de5-4fb0-8331-ff2342e8b030';

-- Fix ALL RLS policies for live_sessions to be consistent
DROP POLICY IF EXISTS "Anyone can view active live sessions" ON public.live_sessions;
DROP POLICY IF EXISTS "Teachers can create live sessions" ON public.live_sessions;
DROP POLICY IF EXISTS "Teachers can update their own live sessions" ON public.live_sessions;
DROP POLICY IF EXISTS "Teachers can delete their own live sessions" ON public.live_sessions;

-- Recreate all policies with consistent role (public)
CREATE POLICY "Anyone can view active live sessions"
ON public.live_sessions
FOR SELECT
TO public
USING (is_active = true);

CREATE POLICY "Teachers can create live sessions"
ON public.live_sessions
FOR INSERT
TO public
WITH CHECK (auth.uid() = teacher_id);

CREATE POLICY "Teachers can update their own live sessions"
ON public.live_sessions
FOR UPDATE
TO public
USING (auth.uid() = teacher_id)
WITH CHECK (auth.uid() = teacher_id);

CREATE POLICY "Teachers can delete their own live sessions"
ON public.live_sessions
FOR DELETE
TO public
USING (auth.uid() = teacher_id);